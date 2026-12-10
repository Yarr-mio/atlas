import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import type { Mailer, MailMessage, MailSender } from '@/infra/mail/mailer.ts';

const CHARSET = 'UTF-8';

/** Amazon SES v2 발송 (운영). 자격 증명 · 리전은 AWS SDK 기본 경로를 따른다 */
export class SesMailer implements Mailer {
  private readonly client: SESv2Client;
  private readonly from: string;

  constructor(sender: MailSender, region: string | undefined) {
    this.client = new SESv2Client(region ? { region } : {});
    this.from = `${sender.name} <${sender.address}>`;
  }

  async send(message: MailMessage): Promise<void> {
    await this.client.send(
      new SendEmailCommand({
        FromEmailAddress: this.from,
        Destination: { ToAddresses: [message.to] },
        Content: {
          Simple: {
            Subject: { Data: message.subject, Charset: CHARSET },
            Body: { Text: { Data: message.text, Charset: CHARSET } },
          },
        },
      }),
    );
  }
}
