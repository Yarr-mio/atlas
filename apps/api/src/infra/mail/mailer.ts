/** 보낼 메일 한 통. 지금은 글 본문만 (예약 발송 · HTML은 W10에서 더한다) */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** 보내는 사람 */
export interface MailSender {
  address: string;
  name: string;
}

/** 즉시 발송. 실패하면 던진다. 테스트에서는 가짜로 바꾼다 */
export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export const MAILER = Symbol('MAILER');
