import { Inject, Injectable } from '@nestjs/common';
import {
  CreateIssueInput,
  type IssueDetail,
  type IssueParam,
  type ProjectParam,
  SseOp,
  type UpdateIssueInput,
} from '@polaris/schema';
import { notFoundError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { issueChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { linkIssueToBranches } from '@/modules/issue/issue-branch-link.ts';
import { versionConflict } from '@/modules/issue/issue-errors.ts';
import {
  assertAssignees,
  assertLabels,
  lastRankIn,
  resolveParent,
} from '@/modules/issue/issue-fields.ts';
import { findIssueDetail, findIssueRow } from '@/modules/issue/issue-read.ts';
import { type IssueContext, IssueScope } from '@/modules/issue/issue-scope.ts';

const PROJECT_NOT_FOUND = '프로젝트를 찾을 수 없습니다.';

type IssueTx = Pick<
  TenantClient,
  'project' | 'issue' | 'issueAssignee' | 'issueLabel'
>;

type WriteTx = IssueTx & Pick<TenantClient, '$queryRaw'>;
type IssueRow = Awaited<ReturnType<typeof findIssueRow>>;

interface Relations {
  workspaceId: string;
  issueId: string;
  assigneeIds?: readonly string[];
  labelIds?: readonly string[];
}

/** 담당 · 라벨을 준 목록으로 바꾼다(준 칸만) */
async function replaceRelations(
  tx: IssueTx,
  { workspaceId, issueId, assigneeIds, labelIds }: Relations,
): Promise<void> {
  if (assigneeIds !== undefined) {
    await tx.issueAssignee.deleteMany({ where: { issueId } });
    await tx.issueAssignee.createMany({
      data: [...new Set(assigneeIds)].map((userId) => ({
        workspaceId,
        issueId,
        userId,
      })),
    });
  }
  if (labelIds !== undefined) {
    await tx.issueLabel.deleteMany({ where: { issueId } });
    await tx.issueLabel.createMany({
      data: [...new Set(labelIds)].map((labelId) => ({
        workspaceId,
        issueId,
        labelId,
      })),
    });
  }
}

/**
 * 이슈 만들기 · 읽기 · 고치기(S-8: RDB 원본, version 낙관적 잠금). 번호는 project.issue_seq 순번(I-6),
 * 새 이슈는 그 상태 열 맨 아래. 하위 이슈는 1단계까지, 상위 상태는 자동으로 바꾸지 않는다. MCP(W14)도 이 서비스를 부른다
 */
@Injectable()
export class IssueService {
  private readonly scope: IssueScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(IssueScope) scope: IssueScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async create(
    userId: string,
    params: ProjectParam,
    raw: CreateIssueInput,
  ): Promise<IssueDetail> {
    const input = CreateIssueInput.parse(raw);
    const context = await this.scope.resolve(userId, params, 'issue.create');
    const { actor, project, tenant } = context;
    await assertAssignees(tenant, input.assigneeIds);
    await assertLabels(tenant, project.id, input.labelIds);
    const number = await tenant.$transaction(async (tx) => {
      const [numbered] = await tx.project.updateManyAndReturn({
        where: { id: project.id, deletedAt: null },
        data: { issueSeq: { increment: 1 } },
      });
      if (!numbered) {
        throw notFoundError(PROJECT_NOT_FOUND);
      }
      const parentId =
        input.parentNumber == null
          ? null
          : await resolveParent(tx, {
              workspaceId: actor.workspaceId,
              projectId: project.id,
              parentNumber: input.parentNumber,
            });
      const created = await tx.issue.create({
        data: {
          workspaceId: actor.workspaceId,
          projectId: project.id,
          number: numbered.issueSeq,
          title: input.title,
          bodyMd: input.bodyMd,
          status: input.status,
          priority: input.priority,
          parentId,
          rank: await lastRankIn(tx, project.id, input.status),
          createdBy: actor.userId,
        },
      });
      await replaceRelations(tx, {
        workspaceId: actor.workspaceId,
        issueId: created.id,
        assigneeIds: input.assigneeIds,
        labelIds: input.labelIds,
      });
      await linkIssueToBranches(tx, {
        workspaceId: actor.workspaceId,
        projectId: project.id,
        projectKey: project.key,
        issueId: created.id,
        number: created.number,
      });
      return created.number;
    });
    const detail = await findIssueDetail(tenant, project.id, number);
    this.publish(context, detail.id, SseOp.enum.created);
    return detail;
  }

  async get(userId: string, params: IssueParam): Promise<IssueDetail> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    return findIssueDetail(tenant, project.id, params.number);
  }

  /** version이 지금 값과 다르면 409 + 지금 값. 상태가 바뀌면 새 열 맨 아래로 간다 */
  async update(
    userId: string,
    params: IssueParam,
    input: UpdateIssueInput,
  ): Promise<IssueDetail> {
    const context = await this.scope.resolve(userId, params, 'issue.edit');
    const { project, tenant } = context;
    const row = await findIssueRow(tenant, project.id, params.number);
    if (row.version !== input.version) {
      throw versionConflict(
        await findIssueDetail(tenant, project.id, params.number),
      );
    }
    await assertAssignees(tenant, input.assigneeIds ?? []);
    await assertLabels(tenant, project.id, input.labelIds ?? []);
    const updated = await tenant.$transaction((tx) =>
      this.write(tx, context, row, input),
    );
    const detail = await findIssueDetail(tenant, project.id, params.number);
    if (!updated) {
      throw versionConflict(detail);
    }
    this.publish(context, detail.id, SseOp.enum.updated);
    return detail;
  }

  /** 트랜잭션 안의 고치기. version이 그새 바뀌었으면 false */
  private async write(
    tx: WriteTx,
    { actor, project }: IssueContext,
    row: IssueRow,
    input: UpdateIssueInput,
  ): Promise<boolean> {
    const parentId =
      input.parentNumber == null
        ? input.parentNumber
        : await resolveParent(tx, {
            workspaceId: actor.workspaceId,
            projectId: project.id,
            parentNumber: input.parentNumber,
            issueId: row.id,
          });
    const statusChanged =
      input.status !== undefined && input.status !== row.status;
    const { count } = await tx.issue.updateMany({
      where: { id: row.id, version: input.version, deletedAt: null },
      data: {
        title: input.title,
        bodyMd: input.bodyMd,
        status: input.status,
        priority: input.priority,
        blocked: input.blocked,
        blockedReason: input.blocked === false ? null : input.blockedReason,
        parentId,
        version: { increment: 1 },
        ...(statusChanged && input.status !== undefined
          ? {
              statusChangedAt: new Date(),
              rank: await lastRankIn(tx, project.id, input.status, row.id),
            }
          : {}),
      },
    });
    if (count === 0) {
      return false;
    }
    await replaceRelations(tx, {
      workspaceId: actor.workspaceId,
      issueId: row.id,
      assigneeIds: input.assigneeIds,
      labelIds: input.labelIds,
    });
    return true;
  }

  private publish({ actor, project }: IssueContext, id: string, op: SseOp) {
    this.events.publish(actor.workspaceId, issueChanged(project.id, id, op));
  }
}
