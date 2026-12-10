import { Global, Module } from '@nestjs/common';
import { ENV } from '@/common/env/env.module.ts';
import { type Env, MailTransport } from '@/common/env/env.ts';
import { MAILER, type Mailer } from '@/infra/mail/mailer.ts';
import { MailpitMailer } from '@/infra/mail/mailpit.mailer.ts';
import { SesMailer } from '@/infra/mail/ses.mailer.ts';

type MailEnv = Pick<
  Env,
  | 'MAIL_TRANSPORT'
  | 'MAIL_FROM'
  | 'MAIL_FROM_NAME'
  | 'SES_REGION'
  | 'MAILPIT_URL'
>;

/** MAIL_TRANSPORT 설정으로 발송 경로를 고른다 */
export function createMailer(env: MailEnv): Mailer {
  const sender = { address: env.MAIL_FROM, name: env.MAIL_FROM_NAME };
  return env.MAIL_TRANSPORT === MailTransport.enum.ses
    ? new SesMailer(sender, env.SES_REGION)
    : new MailpitMailer(sender, env.MAILPIT_URL);
}

@Global()
@Module({
  providers: [{ provide: MAILER, useFactory: createMailer, inject: [ENV] }],
  exports: [MAILER],
})
export class MailModule {}
