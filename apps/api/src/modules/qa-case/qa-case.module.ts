import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { QaCaseController } from '@/modules/qa-case/qa-case.controller.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import { QaTcController } from '@/modules/qa-case/qa-tc.controller.ts';
import { QaTcAccess } from '@/modules/qa-case/qa-tc-access.ts';
import {
  QaTcCollabAccess,
  QaTcCollabServices,
} from '@/modules/qa-case/qa-tc-collab-access.ts';
import { QaTcHistoryService } from '@/modules/qa-case/qa-tc-history.service.ts';
import { QaTcRejectedChanges } from '@/modules/qa-case/qa-tc-rejected.ts';
import { QaTcRejectedController } from '@/modules/qa-case/qa-tc-rejected.controller.ts';
import { QaTcLiveDocuments } from '@/modules/qa-case/qa-tc-live.ts';
import { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';
import { QaTcStoreService } from '@/modules/qa-case/qa-tc-store.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [QaCaseController, QaTcController, QaTcRejectedController],
  providers: [
    QaCaseService,
    QaTcAccess,
    QaTcService,
    QaTcCollabAccess,
    QaTcCollabServices,
    QaTcStoreService,
    QaTcLiveDocuments,
    QaTcHistoryService,
    QaTcRejectedChanges,
  ],
  exports: [
    QaCaseService,
    QaTcService,
    QaTcCollabAccess,
    QaTcCollabServices,
    QaTcStoreService,
    QaTcLiveDocuments,
  ],
})
export class QaCaseModule {}
