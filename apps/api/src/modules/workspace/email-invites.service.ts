import { Inject, Injectable } from '@nestjs/common';
import {
  AuditAction,
  type CreateEmailInvitesInput,
  SseOp,
} from '@polaris/schema';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';
import type { MailMessage } from '@/infra/mail/index.ts';
import { Database, InviteKind } from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import {
  type Inviter,
  InviteMailer,
} from '@/modules/workspace/invite-mailer.service.ts';
import {
  daysFrom,
  EMAIL_INVITE_DAYS,
} from '@/modules/workspace/invite-token.ts';
import {
  type InviteClient,
  inviteChanges,
  inviteNotFound,
  pendingInvite,
} from '@/modules/workspace/pending-invite.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

interface CreatedEmailInvite {
  inviteId: string;
  mail: MailMessage;
}

/** 팀 설정 > 초대: 이메일 초대 · 다시 보내기 (AC-5, F05 · H04) */
@Injectable()
export class EmailInvitesService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly mails: InviteMailer;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(InviteMailer) mails: InviteMailer,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.mails = mails;
    this.events = events;
  }

  /** 같은 주소의 대기 중 초대는 끄고 새로 만든다(이전 토큰 무효). 이미 멤버인 주소는 건너뛴다 */
  async inviteEmails(
    userId: string,
    ws: string,
    input: CreateEmailInvitesInput,
  ): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'member.invite');
    const emails = [...new Set(input.emails.map((e) => e.toLowerCase()))];
    const members = await this.db
      .tenant(actor.workspaceId)
      .workspaceMember.findMany({
        where: { user: { email: { in: emails } } },
        select: { user: { select: { email: true } } },
      });
    const memberEmails = new Set(members.map((m) => m.user.email));
    const inviter = await this.inviterOf(actor);
    const created: CreatedEmailInvite[] = [];
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      for (const email of emails.filter((e) => !memberEmails.has(e))) {
        created.push(await this.create(tx, inviter, email, input.role));
      }
    });
    this.events.publish(
      actor.workspaceId,
      ...created.flatMap(({ inviteId }) =>
        inviteChanges(actor.workspaceId, inviteId, SseOp.enum.created),
      ),
    );
    await this.mails.sendAll(created.map(({ mail }) => mail));
  }

  async resend(userId: string, ws: string, inviteId: string): Promise<void> {
    const actor = await this.access.authorize(ws, userId, 'member.invite');
    const inviter = await this.inviterOf(actor);
    const mail = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const invite = await pendingInvite(tx, inviteId);
        if (invite.kind !== InviteKind.email || invite.email === null) {
          throw inviteNotFound();
        }
        const token = newRandomToken();
        await tx.workspaceInvite.updateMany({
          where: { id: invite.id },
          data: {
            tokenHash: sha256Hex(token),
            expiresAt: daysFrom(new Date(), EMAIL_INVITE_DAYS),
          },
        });
        await recordAudit(tx, {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          action: AuditAction.InviteResend,
          targetType: AuditTarget.Invite,
          targetId: invite.id,
          targetLabel: invite.email,
        });
        return this.mails.compose(inviter, invite.email, invite.role, token);
      });
    this.events.publish(
      actor.workspaceId,
      ...inviteChanges(actor.workspaceId, inviteId, SseOp.enum.updated),
    );
    await this.mails.sendAll([mail]);
  }

  private async create(
    tx: InviteClient,
    inviter: Inviter,
    email: string,
    role: CreateEmailInvitesInput['role'],
  ): Promise<CreatedEmailInvite> {
    const { actor } = inviter;
    await tx.workspaceInvite.updateMany({
      where: {
        kind: InviteKind.email,
        email,
        revokedAt: null,
        acceptedBy: null,
      },
      data: { revokedAt: new Date() },
    });
    const token = newRandomToken();
    const invite = await tx.workspaceInvite.create({
      data: {
        workspaceId: actor.workspaceId,
        kind: InviteKind.email,
        email,
        role,
        tokenHash: sha256Hex(token),
        expiresAt: daysFrom(new Date(), EMAIL_INVITE_DAYS),
        invitedBy: actor.userId,
      },
    });
    await recordAudit(tx, {
      workspaceId: actor.workspaceId,
      actorUserId: actor.userId,
      action: AuditAction.InviteCreate,
      targetType: AuditTarget.Invite,
      targetId: invite.id,
      targetLabel: `${email} · ${role}`,
    });
    return {
      inviteId: invite.id,
      mail: this.mails.compose(inviter, email, role, token),
    };
  }

  private async inviterOf(actor: WorkspaceActor): Promise<Inviter> {
    const user = await this.db.global.user.findUniqueOrThrow({
      where: { id: actor.userId },
      select: { name: true },
    });
    return { actor, name: user.name };
  }
}
