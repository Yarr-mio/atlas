import type { Mailer, MailMessage, MailSender } from '@/infra/mail/mailer.ts';

const SEND_PATH = '/api/v1/send';

/** 로컬 · 테스트용 Mailpit 발송 (HTTP 발송 API). 받은 메일은 Mailpit 화면에서 본다 */
export class MailpitMailer implements Mailer {
  private readonly sender: MailSender;
  private readonly endpoint: string;

  constructor(sender: MailSender, baseUrl: string) {
    this.sender = sender;
    this.endpoint = new URL(SEND_PATH, baseUrl).toString();
  }

  async send(message: MailMessage): Promise<void> {
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        From: { Email: this.sender.address, Name: this.sender.name },
        To: [{ Email: message.to }],
        Subject: message.subject,
        Text: message.text,
      }),
    });
    if (!response.ok) {
      throw new Error(`Mailpit 발송 실패: ${response.status}`);
    }
  }
}
