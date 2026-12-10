import { Injectable, Logger } from '@nestjs/common';

export interface InviteMail {
  to: string;
  workspaceName: string;
  inviterName: string;
  url: string;
}

/** 초대 메일 발송 인터페이스. 발송 모듈(W02-04 infra/mail)이 머지되면 그 구현으로 바꾼다 */
export interface InviteMailer {
  sendInvite(mail: InviteMail): Promise<void>;
}

export const INVITE_MAILER = Symbol('INVITE_MAILER');

/** 발송 모듈이 없는 동안의 자리: 보내지 않고 남겼다는 사실만 로그로 남긴다(주소 · 링크는 남기지 않음) */
@Injectable()
export class PendingInviteMailer implements InviteMailer {
  private readonly logger = new Logger(PendingInviteMailer.name);

  sendInvite(mail: InviteMail): Promise<void> {
    this.logger.warn(
      `초대 메일 발송 모듈이 없어 보내지 않았다 (팀: ${mail.workspaceName})`,
    );
    return Promise.resolve();
  }
}
