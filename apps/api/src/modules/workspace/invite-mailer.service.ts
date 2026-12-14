import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ErrorCode, type InviteRole } from '@polaris/schema';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { AppError } from '@/common/errors/app-error.ts';
import { MAILER, type Mailer, type MailMessage } from '@/infra/mail/index.ts';
import { inviteMail } from '@/modules/workspace/invite-mail.ts';
import { inviteUrl } from '@/modules/workspace/invite-token.ts';
import type { WorkspaceActor } from '@/modules/workspace/workspace-access.service.ts';

export interface Inviter {
  actor: WorkspaceActor;
  name: string;
}

/** 초대 메일 만들기 · 보내기 (H04) */
@Injectable()
export class InviteMailer {
  private readonly logger = new Logger(InviteMailer.name);
  private readonly mailer: Mailer;
  private readonly appOrigin: string;

  constructor(
    @Inject(MAILER) mailer: Mailer,
    @Inject(ENV) env: Pick<Env, 'APP_ORIGIN'>,
  ) {
    this.mailer = mailer;
    this.appOrigin = env.APP_ORIGIN;
  }

  compose(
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
  async sendAll(mails: MailMessage[]): Promise<void> {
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
}
