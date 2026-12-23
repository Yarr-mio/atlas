import { Inject, Injectable } from '@nestjs/common';
import {
  ISSUE_CLAIM_TTL_MS,
  type IssueParam,
  type IssuePerson,
  PostStatusUpdateInput,
  type PostStatusUpdateResult,
  SseOp,
} from '@polaris/schema';
import { lockIssues, type TenantClient } from '@/infra/prisma/index.ts';
import { issueChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { issueNotFound } from '@/modules/issue/issue-errors.ts';
import { assertAssignees, lastRankIn } from '@/modules/issue/issue-fields.ts';
import { inboxChanges, notifyHandoff } from '@/modules/issue/issue-inbox.ts';
import {
  blockedAfter,
  ClaimAction,
  claimActionOf,
  type StatusChange,
  statusAfter,
  statusUpdateData,
} from '@/modules/issue/issue-progress-rules.ts';
import { findIssueDetail, findIssueRow } from '@/modules/issue/issue-read.ts';
import { type IssueContext, IssueScope } from '@/modules/issue/issue-scope.ts';
import {
  assertLinkDocs,
  readLinkTitles,
} from '@/modules/issue/status-update-links.ts';
import {
  STATUS_UPDATE_SELECT,
  toStatusUpdateItem,
} from '@/modules/issue/status-update-view.ts';

type Input = ReturnType<typeof PostStatusUpdateInput.parse>;

/** 트랜잭션 안에서 쓰는 테이블 */
type ProgressTx = Pick<
  TenantClient,
  | 'issue'
  | 'issueClaim'
  | 'issueAssignee'
  | 'statusUpdate'
  | 'inboxItem'
  | 'workspaceMember'
  | '$queryRaw'
>;

export interface PostOptions {
  /** 에이전트(MCP, W14)가 남기면 그 토큰 */
  viaGrantId?: string | null;
}

/** 한 번의 기록이 쓰는 범위 */
interface WriteScope {
  actor: IssueContext['actor'];
  projectId: string;
  issueId: string;
  input: Input;
  viaGrantId: string | null;
}

interface Written {
  updateId: string;
  otherClaim: IssuePerson | null;
  inboxRecipients: string[];
}

/**
 * 진행 기록(I-2 · I-4): 한 요청으로 기록 · 작업 점유 · 상태 · 막힘 · (인계면) 담당을 한 트랜잭션에서 바꾼다.
 * 점유는 잠금이 아니라 표시: 다른 사람이 점유 중이어도 막지 않고 otherClaim으로 알린다. MCP post_status_update가 그대로 부른다
 */
@Injectable()
export class IssueProgressService {
  private readonly scope: IssueScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(IssueScope) scope: IssueScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async post(
    userId: string,
    params: IssueParam,
    raw: PostStatusUpdateInput,
    options: PostOptions = {},
  ): Promise<PostStatusUpdateResult> {
    const input = PostStatusUpdateInput.parse(raw);
    const context = await this.scope.resolve(userId, params, 'issue.edit');
    const { actor, project, tenant } = context;
    const issue = await findIssueRow(tenant, project.id, params.number);
    await assertAssignees(tenant, input.assigneeIds ?? []);
    await assertLinkDocs(tenant, project.id, input.links);
    const written = await tenant.$transaction((tx) =>
      this.write(tx, {
        actor,
        projectId: project.id,
        issueId: issue.id,
        input,
        viaGrantId: options.viaGrantId ?? null,
      }),
    );
    this.events.publish(
      actor.workspaceId,
      issueChanged(project.id, issue.id, SseOp.enum.updated),
      ...inboxChanges(written.inboxRecipients),
    );
    const update = await tenant.statusUpdate.findUniqueOrThrow({
      where: { id: written.updateId },
      select: STATUS_UPDATE_SELECT,
    });
    return {
      update: toStatusUpdateItem(
        update,
        await readLinkTitles(tenant, [update]),
      ),
      issue: await findIssueDetail(tenant, project.id, params.number),
      otherClaim: written.otherClaim,
    };
  }

  private async write(tx: ProgressTx, w: WriteScope): Promise<Written> {
    await lockIssues(tx, w.actor.workspaceId, [w.issueId]);
    const issue = await tx.issue.findFirst({
      where: { id: w.issueId, deletedAt: null },
      select: {
        status: true,
        claim: {
          select: { userId: true, member: { select: { user: true } } },
        },
      },
    });
    if (!issue) {
      throw issueNotFound();
    }
    const holder = issue.claim;
    await this.applyClaim(tx, w, holder);
    const status = {
      from: issue.status,
      to: statusAfter(w.input.kind, issue.status),
    };
    await this.applyIssue(tx, w, status);
    const update = await tx.statusUpdate.create({
      data: {
        workspaceId: w.actor.workspaceId,
        issueId: w.issueId,
        actorUserId: w.actor.userId,
        viaGrantId: w.viaGrantId,
        ...statusUpdateData(w.input, status),
      },
      select: { id: true },
    });
    return {
      updateId: update.id,
      otherClaim:
        holder && holder.userId !== w.actor.userId
          ? { userId: holder.userId, name: holder.member.user.name }
          : null,
      inboxRecipients: await this.handOver(tx, w, update.id),
    };
  }

  /** start는 점유를 만들거나 넘겨받고, handoff · done은 해제, 나머지는 점유한 사람이 기록하면 연장 */
  private async applyClaim(
    tx: ProgressTx,
    { actor, issueId, input, viaGrantId }: WriteScope,
    holder: { userId: string } | null,
  ): Promise<void> {
    const expiresAt = new Date(Date.now() + ISSUE_CLAIM_TTL_MS);
    const action = claimActionOf(input.kind);
    if (action === ClaimAction.Release) {
      await tx.issueClaim.deleteMany({ where: { issueId } });
      return;
    }
    if (action === ClaimAction.Take) {
      const claim = {
        userId: actor.userId,
        viaGrantId,
        branch: input.branch ?? null,
        expiresAt,
      };
      await tx.issueClaim.upsert({
        where: { issueId },
        create: { workspaceId: actor.workspaceId, issueId, ...claim },
        update: claim,
      });
      return;
    }
    if (holder?.userId === actor.userId) {
      await tx.issueClaim.update({ where: { issueId }, data: { expiresAt } });
    }
  }

  /**
   * 상태(바뀌면 새 열 맨 아래) · 막힘을 바꾼다. version은 올리지 않아(담당이 바뀌는 인계만 handOver가 올린다), 기록을
   * 남겨도 고치던 사람이 충돌을 만나지 않는다. 바꿀 칸이 없는 기록(인계)도 최근 바뀐 순에 오르게 updatedAt은 늘 쓴다
   */
  private async applyIssue(
    tx: ProgressTx,
    { projectId, issueId, input }: WriteScope,
    status: StatusChange,
  ): Promise<void> {
    await tx.issue.update({
      where: { id: issueId },
      data: {
        ...blockedAfter(input.kind, input.summary),
        updatedAt: new Date(),
        ...(status.from === status.to
          ? {}
          : {
              status: status.to,
              statusChangedAt: new Date(),
              rank: await lastRankIn(tx, projectId, status.to, issueId),
            }),
      },
    });
  }

  /**
   * 인계에서 담당을 바꾸면 담당을 그 목록으로 바꾸고 받은 사람에게 issue_handoff. 담당은 속성이라 실제로 바뀌면
   * version을 올려, 인계 전에 읽은 담당 목록으로 저장하는 사람이 인계받은 사람을 모르고 빼지 못하게 한다
   */
  private async handOver(
    tx: ProgressTx,
    { actor, issueId, input }: WriteScope,
    statusUpdateId: string,
  ): Promise<string[]> {
    if (input.assigneeIds === undefined) {
      return [];
    }
    const receiverIds = [...new Set(input.assigneeIds)];
    const before = await tx.issueAssignee.findMany({
      where: { issueId },
      select: { userId: true },
    });
    const kept = new Set(before.map(({ userId }) => userId));
    if (
      kept.size !== receiverIds.length ||
      receiverIds.some((id) => !kept.has(id))
    ) {
      await tx.issue.update({
        where: { id: issueId },
        data: { version: { increment: 1 } },
      });
    }
    await tx.issueAssignee.deleteMany({ where: { issueId } });
    await tx.issueAssignee.createMany({
      data: receiverIds.map((userId) => ({
        workspaceId: actor.workspaceId,
        issueId,
        userId,
      })),
    });
    return notifyHandoff(tx, {
      workspaceId: actor.workspaceId,
      statusUpdateId,
      actorId: actor.userId,
      receiverIds,
    });
  }
}
