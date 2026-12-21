import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { InboxController } from '@/modules/inbox/inbox.controller.ts';
import { InboxCleanup } from '@/modules/inbox/inbox-cleanup.service.ts';
import { InboxExpiry } from '@/modules/inbox/inbox-expiry.service.ts';
import { InboxService } from '@/modules/inbox/inbox.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 나에게 온 요청(알림 노트). 행을 만드는 일은 원천 모듈이 deliverInbox로 한다 */
@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [InboxController],
  providers: [InboxService, InboxExpiry, InboxCleanup],
})
export class InboxModule {}
