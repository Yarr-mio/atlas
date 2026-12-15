import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type AcceptedInvite,
  AuditAction,
  ErrorCode,
  type InvitePreview,
  SseEntity,
  SseOp,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  Database,
  InviteKind,
  type TenantClient,
  type WorkspaceInvite,
} from '@/infra/prisma/index.ts';
import { auditLogAdded, RealtimeBus } from '@/infra/realtime/index.ts';
import {
  AuditService,
  AuditTarget,
} from '@/modules/workspace/audit.service.ts';
import {
  type FoundInvite,
  findInviteByToken,
} from '@/modules/workspace/invite-lookup.ts';
import {
  InviteState,
  inviteStateOf,
  matchesInviteEmail,
} from '@/modules/workspace/invite-state.ts';

// 리뷰(2026-12-17): 감사 대상 종류를 audit.service의 AuditTarget으로 바꿨다

type AcceptClient = Pick<
  TenantClient,
  'workspaceInvite' | 'workspaceMember' | 'auditLog' | 'user' | 'workspace'
>;

function closedError(): AppError {
  return new AppError(
    ErrorCode.InviteInvalid,
    HttpStatus.GONE,
    '이미 사용했거나 취소된 초대입니다.',
  );
}

function expiredError(): AppError {
  return new AppError(
    ErrorCode.InviteExpired,
    HttpStatus.GONE,
    '만료된 초대입니다. 초대한 사람에게 다시 요청해 주세요.',
  );
}

/** 열린 초대만 통과. 만료 · 닫힘은 각자의 에러 (AC-6 · AC-7) */
function assertOpen(invite: WorkspaceInvite, now: Date): void {
  const state = inviteStateOf(invite, now);
  if (state === InviteState.Expired) {
    throw expiredError();
  }
  if (state === InviteState.Closed) {
    throw closedError();
  }
}

/** 초대 열기 · 수락 (A03 · K03, AC-5 · AC-6 · AC-7) */
@Injectable()
export class InviteAcceptanceService {
  private readonly db: Database;
  private readonly audit: AuditService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(AuditService) audit: AuditService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.audit = audit;
    this.events = events;
  }

  async preview(token: string): Promise<InvitePreview> {
    const { workspaceId, invite } = await this.find(token);
    assertOpen(invite, new Date());
    const [workspace, inviter] = await Promise.all([
      this.db.global.workspace.findUniqueOrThrow({
        where: { id: workspaceId },
        select: { name: true, slug: true },
      }),
      this.db.global.user.findUniqueOrThrow({
        where: { id: invite.invitedBy },
        select: { name: true },
      }),
    ]);
    return {
      workspaceName: workspace.name,
      workspaceSlug: workspace.slug,
      inviterName: inviter.name,
      role: invite.role,
      email: invite.email,
    };
  }

  /** 이미 멤버면 그냥 그 팀으로. 이메일 초대는 인증된 이메일이 같아야 한다 */
  async accept(token: string, userId: string): Promise<AcceptedInvite> {
    const found = await this.find(token);
    const { accepted, joined } = await this.db
      .tenant(found.workspaceId)
      .$transaction((tx) => this.acceptIn(tx, found, userId));
    if (joined) {
      this.events.publish(
        found.workspaceId,
        {
          entity: SseEntity.enum.invite,
          op: SseOp.enum.updated,
          id: found.invite.id,
        },
        {
          entity: SseEntity.enum.membership,
          op: SseOp.enum.created,
          id: userId,
        },
        auditLogAdded(found.workspaceId),
      );
    }
    return accepted;
  }

  private async acceptIn(
    tx: AcceptClient,
    { workspaceId, invite }: FoundInvite,
    userId: string,
  ): Promise<{ accepted: AcceptedInvite; joined: boolean }> {
    const workspace = await tx.workspace.findUniqueOrThrow({
      where: { id: workspaceId },
      select: { slug: true },
    });
    const accepted = { workspaceSlug: workspace.slug };
    const membership = await tx.workspaceMember.findFirst({
      where: { userId },
      select: { userId: true },
    });
    if (membership) {
      return { accepted, joined: false };
    }
    assertOpen(invite, new Date());
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, identities: true },
    });
    if (invite.kind === InviteKind.email && invite.email !== null) {
      this.assertEmailMatches(
        invite.email,
        user.identities.flatMap((i) => (i.emailVerified ? [i.email] : [])),
      );
    }
    await this.consume(tx, invite, userId);
    await tx.workspaceMember.create({
      data: { workspaceId, userId, role: invite.role },
    });
    await this.audit.record(tx, {
      workspaceId,
      actorUserId: userId,
      action: AuditAction.InviteAccept,
      targetType: AuditTarget.Member,
      targetId: userId,
      targetLabel: `${user.email} · ${invite.role}`,
      metadata: { inviteId: invite.id, kind: invite.kind },
    });
    return { accepted, joined: true };
  }

  private assertEmailMatches(
    inviteEmail: string,
    verifiedEmails: string[],
  ): void {
    if (!matchesInviteEmail(inviteEmail, verifiedEmails)) {
      throw new AppError(
        ErrorCode.InviteEmailMismatch,
        HttpStatus.FORBIDDEN,
        '이 초대는 다른 이메일로 보낸 것입니다.',
      );
    }
  }

  /** 같은 초대를 동시에 쓰면 먼저 쓴 쪽만 통과한다(읽은 값과 같을 때만 갱신) */
  private async consume(
    tx: AcceptClient,
    invite: WorkspaceInvite,
    userId: string,
  ): Promise<void> {
    const data =
      invite.kind === InviteKind.email
        ? { acceptedBy: userId }
        : { useCount: invite.useCount + 1 };
    const { count } = await tx.workspaceInvite.updateMany({
      where: {
        id: invite.id,
        revokedAt: null,
        acceptedBy: null,
        useCount: invite.useCount,
      },
      data,
    });
    if (count === 0) {
      throw closedError();
    }
  }

  private async find(token: string): Promise<FoundInvite> {
    const found = await findInviteByToken(this.db, token);
    if (!found) {
      throw closedError();
    }
    return found;
  }
}
