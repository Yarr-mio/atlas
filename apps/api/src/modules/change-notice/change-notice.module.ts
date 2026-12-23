import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ChangeNoticeController } from '@/modules/change-notice/change-notice.controller.ts';
import { ChangeNoticeMailer } from '@/modules/change-notice/change-notice-mailer.service.ts';
import { ChangeNoticeResponseController } from '@/modules/change-notice/change-notice-response.controller.ts';
import { ChangeNoticeResponseService } from '@/modules/change-notice/change-notice-response.service.ts';
import { ChangeNoticeService } from '@/modules/change-notice/change-notice.service.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';
import { InboxMailModule } from '@/modules/inbox-mail/inbox-mail.module.ts';
import { VersionModule } from '@/modules/version/version.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 기획 변경 알림(W12-03, CD-20 ~ CD-25). 알림을 만드는 일은 버전 모듈이 sendChangeNotices로 한다 */
@Module({
  imports: [
    AuthModule,
    WorkspaceModule,
    DocumentModule,
    VersionModule,
    InboxMailModule,
  ],
  controllers: [ChangeNoticeController, ChangeNoticeResponseController],
  providers: [
    ChangeNoticeService,
    ChangeNoticeResponseService,
    ChangeNoticeMailer,
  ],
})
export class ChangeNoticeModule {}
