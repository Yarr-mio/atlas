import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import {
  AuditAction,
  type CreatedInviteLink,
  type CreateEmailInvitesInput,
  type CreateInviteLinkInput,
  ErrorCode,
  type InviteOverview,
  type InviteRole,
} from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { AppError } from '@/common/errors/app-error.ts';
import { MAILER, type Mailer, type MailMessage } from '@/infra/mail/index.ts';
import {
  Database,
  InviteKind,
  type TenantClient,
  type WorkspaceInvite,
} from '@/infra/prisma/index.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';
import { sealInviteToken } from '@/modules/workspace/invite-link-cipher.ts';
import {
  linkCopyUrl,
  toInviteLink,
} from '@/modules/workspace/invite-link-view.ts';
import { inviteMail } from '@/modules/workspace/invite-mail.ts';
import {
  daysFrom,
  EMAIL_INVITE_DAYS,
  hashInviteToken,
  inviteUrl,
  newInviteToken,
} from '@/modules/workspace/invite-token.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

const INVITE_TARGET = 'invite';

interface Inviter {
  actor: WorkspaceActor;
  name: string;
}

type InviteClient = Pick<TenantClient, 'workspaceInvite' | 'auditLog'>;

function linkLabel(input: CreateInviteLinkInput): string {
  return input.maxUses === null
    ? input.role
    : `${input.role} · 최대 ${input.maxUses}회`;
}

/** 팀 설정 > 초대: 이메일 초대 · 다시 보내기 · 취소, 초대 링크 만들기 · 끄기 (AC-5~7, F05 · H04 · K04) */
@Injectable()
export class InvitesService {
  private readonly logger = new Logger(InvitesService.name);
  private readonly db: Database;
  private readonly audit: AuditService;
  private readonly mailer: Mailer;
  private readonly appOrigin: string;
  private readonly linkKey: Buffer;

  constructor(
    @Inject(Database) db: Database,
    @Inject(AuditService) audit: AuditService,
    @Inject(MAILER) mailer: Mailer,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN' | 'INVITE_LINK_KEY'>,
  ) {
    this.db = db;
    this.audit = audit;
    this.mailer = mailer;
    this.appOrigin = env.APP_ORIGIN;
    this.linkKey = Buffer.from(env.INVITE_LINK_KEY, 'base64');
  }

  /** 대기 중인 이메일 초대(수락 · 취소 전) + 켜진 링크 */
  async overview(actor: WorkspaceActor): Promise<InviteOverview> {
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

  /** 같은 주소의 대기 중 초대는 끄고 새로 만든다(이전 토큰 무효). 이미 멤버인 주소는 건너뛴다 */
  async inviteEmails(
    actor: WorkspaceActor,
    input: CreateEmailInvitesInput,
  ): Promise<void> {
    const emails = [...new Set(input.emails.map((e) => e.toLowerCase()))];
    const members = await this.db
      .tenant(actor.workspaceId)
      .workspaceMember.findMany({
        where: { user: { email: { in: emails } } },
        select: { user: { select: { email: true } } },
      });
    const memberEmails = new Set(members.map((m) => m.user.email));
    const inviter = await this.inviterOf(actor);
    const mails: MailMessage[] = [];
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      for (const email of emails.filter((e) => !memberEmails.has(e))) {
        mails.push(
          await this.createEmailInvite(tx, inviter, email, input.role),
        );
      }
    });
    await this.send(mails);
  }

  async resend(actor: WorkspaceActor, inviteId: string): Promise<void> {
    const inviter = await this.inviterOf(actor);
    const mail = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const invite = await this.pendingInvite(tx, inviteId);
        if (invite.kind !== InviteKind.email || invite.email === null) {
          throw this.notFound();
        }
        const token = newInviteToken();
        await tx.workspaceInvite.updateMany({
          where: { id: invite.id },
          data: {
            tokenHash: hashInviteToken(token),
            expiresAt: daysFrom(new Date(), EMAIL_INVITE_DAYS),
          },
        });
        await this.audit.record(tx, {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          action: AuditAction.InviteResend,
          targetType: INVITE_TARGET,
          targetId: invite.id,
          targetLabel: invite.email,
        });
        return this.mailOf(inviter, invite.email, invite.role, token);
      });
    await this.send([mail]);
  }

  /** 이메일 초대 취소 · 초대 링크 끄기. 끈 링크는 암호문도 지워 다시 꺼낼 수 없게 한다 */
  async revoke(actor: WorkspaceActor, inviteId: string): Promise<void> {
    await this.db.tenant(actor.workspaceId).$transaction(async (tx) => {
      const invite = await this.pendingInvite(tx, inviteId);
      await tx.workspaceInvite.updateMany({
        where: { id: invite.id },
        data: { revokedAt: new Date(), tokenCiphertext: null },
      });
      const isLink = invite.kind === InviteKind.link;
      await this.audit.record(tx, {
        workspaceId: actor.workspaceId,
        actorUserId: actor.userId,
        action: isLink
          ? AuditAction.InviteLinkRevoke
          : AuditAction.InviteRevoke,
        targetType: INVITE_TARGET,
        targetId: invite.id,
        targetLabel: invite.email ?? invite.role,
      });
    });
  }

  async createLink(
    actor: WorkspaceActor,
    input: CreateInviteLinkInput,
  ): Promise<CreatedInviteLink> {
    const token = newInviteToken();
    const sealed = sealInviteToken(this.linkKey, token, actor.workspaceId);
    const row = await this.db
      .tenant(actor.workspaceId)
      .$transaction(async (tx) => {
        const created = await tx.workspaceInvite.create({
          data: {
            workspaceId: actor.workspaceId,
            kind: InviteKind.link,
            role: input.role,
            tokenHash: hashInviteToken(token),
            tokenCiphertext: sealed,
            expiresAt: daysFrom(new Date(), input.expiresInDays),
            maxUses: input.maxUses,
            invitedBy: actor.userId,
          },
        });
        await this.audit.record(tx, {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          action: AuditAction.InviteLinkCreate,
          targetType: INVITE_TARGET,
          targetId: created.id,
          targetLabel: linkLabel(input),
        });
        return created;
      });
    const url = inviteUrl(this.appOrigin, token);
    return { link: toInviteLink(row, url), url };
  }

  private async createEmailInvite(
    tx: InviteClient,
    inviter: Inviter,
    email: string,
    role: CreateEmailInvitesInput['role'],
  ): Promise<MailMessage> {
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
    const token = newInviteToken();
    const invite = await tx.workspaceInvite.create({
      data: {
        workspaceId: actor.workspaceId,
        kind: InviteKind.email,
        email,
        role,
        tokenHash: hashInviteToken(token),
        expiresAt: daysFrom(new Date(), EMAIL_INVITE_DAYS),
        invitedBy: actor.userId,
      },
    });
    await this.audit.record(tx, {
      workspaceId: actor.workspaceId,
      actorUserId: actor.userId,
      action: AuditAction.InviteCreate,
      targetType: INVITE_TARGET,
      targetId: invite.id,
      targetLabel: `${email} · ${role}`,
    });
    return this.mailOf(inviter, email, role, token);
  }

  private async pendingInvite(
    tx: InviteClient,
    inviteId: string,
  ): Promise<WorkspaceInvite> {
    const invite = await tx.workspaceInvite.findFirst({
      where: { id: inviteId, revokedAt: null, acceptedBy: null },
    });
    if (!invite) {
      throw this.notFound();
    }
    return invite;
  }

  private async inviterOf(actor: WorkspaceActor): Promise<Inviter> {
    const user = await this.db.global.user.findUniqueOrThrow({
      where: { id: actor.userId },
      select: { name: true },
    });
    return { actor, name: user.name };
  }

  private mailOf(
    inviter: Inviter,
    email: string,
    role: InviteRole,
    token: string,
  ): MailMessage {
    return inviteMail({
      to: email,
      workspaceName: inviter.actor.name,
      inviterName: inviter.name,
      role,
      url: inviteUrl(this.appOrigin, token),
    });
  }

  /** 초대는 이미 저장됐으므로 한 통이 실패해도 나머지는 보내고, 실패가 있으면 다시 보내기를 안내한다 */
  private async send(mails: MailMessage[]): Promise<void> {
    let failed = 0;
    for (const mail of mails) {
      try {
        await this.mailer.send(mail);
      } catch (error) {
        failed += 1;
        this.logger.error({ err: error }, '초대 메일 발송 실패');
      }
    }
    if (failed > 0) {
      throw new AppError(
        ErrorCode.MailSendFailed,
        HttpStatus.BAD_GATEWAY,
        `초대 메일 ${failed}통을 보내지 못했습니다. 초대 목록에서 다시 보내 주세요.`,
      );
    }
  }

  private notFound(): AppError {
    return new AppError(
      ErrorCode.RequestNotFound,
      HttpStatus.NOT_FOUND,
      '대기 중인 초대를 찾을 수 없습니다.',
    );
  }
}
