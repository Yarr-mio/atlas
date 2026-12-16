import { Inject, Injectable } from '@nestjs/common';
import {
  AuditAction,
  type CreatedInviteLink,
  type CreateInviteLinkInput,
  type InviteOverview,
  SseOp,
} from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { Database, InviteKind } from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import { sealInviteToken } from '@/modules/workspace/invite-link-cipher.ts';
import {
  linkCopyUrl,
  toInviteLink,
} from '@/modules/workspace/invite-link-view.ts';
import { daysFrom, inviteUrl } from '@/modules/workspace/invite-token.ts';
import {
  inviteChanges,
  pendingInvite,
} from '@/modules/workspace/pending-invite.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

function linkLabel(input: CreateInviteLinkInput): string {
  return input.maxUses === null
    ? input.role
    : `${input.role} · 최대 ${input.maxUses}회`;
}

/** 팀 설정 > 초대: 목록 · 취소, 초대 링크 만들기 · 끄기 (AC-6 · AC-7, F05 · K04). 이메일 보내기는 EmailInvitesService */
@Injectable()
export class InvitesService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly appOrigin: string;
  private readonly linkKey: Buffer;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN' | 'INVITE_LINK_KEY'>,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.appOrigin = env.APP_ORIGIN;
    this.linkKey = Buffer.from(env.INVITE_LINK_KEY, 'base64');
    this.events = events;
  }

  /** 대기 중인 이메일 초대(수락 · 취소 전) + 켜진 링크 */
  async overview(userId: string, ws: string): Promise<InviteOverview> {
    const actor = await this.access.authorize(ws, userId, 'member.invite');
    const rows = await this.db
      .tenant(actor.workspaceId)
      .workspaceInvite.findMany({
        where: { revokedAt: null, acceptedBy: null },
        orderBy: { createdAt: 'desc' },
        include: { inviter: { select: { name: true } } },
      });
    return {
      emails: rows.flatMap((row) =>
        row.kind === InviteKind.email && row.email !== null
          ? [
              {
                id: row.id,
                email: row.email,
                role: row.role,
                invitedBy: row.inviter.name,
                expiresAt: row.expiresAt.toISOString(),
              },
            ]
          : [],
      ),
      links: rows
        .filter((row) => row.kind === InviteKind.link)
        .map((row) =>
          toInviteLink(row, linkCopyUrl(this.linkKey, this.appOrigin, row)),
        ),
    };
  }

  /** 이메일 초대 취소 · 초대 링크 끄기. 끈 링크는 암호문도 지워 다시 꺼낼 수 없게 한다 */
  async revoke(userId: string, ws: string, inviteId: string): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'member.invite');
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      const invite = await pendingInvite(tx, inviteId);
      await tx.workspaceInvite.updateMany({
        where: { id: invite.id },
        data: { revokedAt: new Date(), tokenCiphertext: null },
      });
      const isLink = invite.kind === InviteKind.link;
      await recordAudit(tx, {
        workspaceId: actor.workspaceId,
        actorUserId: actor.userId,
        action: isLink
          ? AuditAction.InviteLinkRevoke
          : AuditAction.InviteRevoke,
        targetType: AuditTarget.Invite,
        targetId: invite.id,
        targetLabel: invite.email ?? invite.role,
      });
    });
    this.events.publish(
      actor.workspaceId,
      ...inviteChanges(actor.workspaceId, inviteId, SseOp.enum.deleted),
    );
  }

  async createLink(
    userId: string,
    ws: string,
    input: CreateInviteLinkInput,
  ): Promise<CreatedInviteLink> {
    const actor = await this.access.authorize(ws, userId, 'member.invite');
    const token = newRandomToken();
    const sealed = sealInviteToken(this.linkKey, token, actor.workspaceId);
    const row = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const created = await tx.workspaceInvite.create({
          data: {
            workspaceId: actor.workspaceId,
            kind: InviteKind.link,
            role: input.role,
            tokenHash: sha256Hex(token),
            tokenCiphertext: sealed,
            expiresAt: daysFrom(new Date(), input.expiresInDays),
            maxUses: input.maxUses,
            invitedBy: actor.userId,
          },
        });
        await recordAudit(tx, {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          action: AuditAction.InviteLinkCreate,
          targetType: AuditTarget.Invite,
          targetId: created.id,
          targetLabel: linkLabel(input),
        });
        return created;
      });
    this.events.publish(
      actor.workspaceId,
      ...inviteChanges(actor.workspaceId, row.id, SseOp.enum.created),
    );
    const url = inviteUrl(this.appOrigin, token);
    return { link: toInviteLink(row, url), url };
  }
}
