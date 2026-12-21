import { Module } from '@nestjs/common';
import { InboxMailDelivery } from '@/modules/inbox-mail/inbox-mail-delivery.service.ts';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';
import { INBOX_MAIL_STORE } from '@/modules/inbox-mail/inbox-mail-store.ts';
import { InboxMailTemplates } from '@/modules/inbox-mail/inbox-mail-templates.ts';
import { PrismaInboxMailStore } from '@/modules/inbox-mail/prisma-inbox-mail-store.ts';

/** 받은함 메일 예약 발송. 메일을 보내는 kind의 모듈(W12)은 이 모듈을 import해 InboxMailTemplates에 등록한다 */
@Module({
  providers: [
    { provide: INBOX_MAIL_STORE, useClass: PrismaInboxMailStore },
    InboxMailTemplates,
    InboxMailDelivery,
    InboxMailSchedule,
  ],
  exports: [InboxMailTemplates],
})
export class InboxMailModule {}
