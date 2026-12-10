import { describe, expect, it } from 'vitest';
import { createMailer } from '@/infra/mail/mail.module.ts';
import { MailpitMailer } from '@/infra/mail/mailpit.mailer.ts';
import { SesMailer } from '@/infra/mail/ses.mailer.ts';

const base = {
  MAIL_FROM: 'no-reply@polaris.local',
  MAIL_FROM_NAME: 'Polaris Atlas',
  SES_REGION: 'ap-northeast-2',
  MAILPIT_URL: 'http://localhost:8025',
};

describe('createMailer', () => {
  it('MAIL_TRANSPORT로 SES · Mailpit을 고른다', () => {
    expect(createMailer({ ...base, MAIL_TRANSPORT: 'ses' })).toBeInstanceOf(
      SesMailer,
    );
    expect(createMailer({ ...base, MAIL_TRANSPORT: 'mailpit' })).toBeInstanceOf(
      MailpitMailer,
    );
  });
});
