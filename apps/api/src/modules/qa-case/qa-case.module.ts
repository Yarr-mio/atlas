import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { QaBugController } from '@/modules/qa-case/qa-bug.controller.ts';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import { QaBugDetailSupport } from '@/modules/qa-case/qa-bug-detail-support.ts';
import { QaBugKindService } from '@/modules/qa-case/qa-bug-kind.service.ts';
import { QaBugService } from '@/modules/qa-case/qa-bug.service.ts';
import { QaCaseController } from '@/modules/qa-case/qa-case.controller.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import { QaCompletionController } from '@/modules/qa-case/qa-completion.controller.ts';
import { QaCompletionService } from '@/modules/qa-case/qa-completion.service.ts';
import { QaIncidentCollabService } from '@/modules/qa-case/qa-incident-collab.service.ts';
import { QaIncidentController } from '@/modules/qa-case/qa-incident.controller.ts';
import { QaIncidentService } from '@/modules/qa-case/qa-incident.service.ts';
import { QaTaskController } from '@/modules/qa-case/qa-task.controller.ts';
import { QaTaskService } from '@/modules/qa-case/qa-task.service.ts';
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
  controllers: [
    QaCaseController,
    QaCompletionController,
    QaBugController,
    QaIncidentController,
    QaTcController,
    QaTcRejectedController,
    QaTaskController,
  ],
  providers: [
    QaCaseService,
    QaCompletionService,
    QaBugService,
    QaBugDetailService,
    QaBugDetailSupport,
    QaBugKindService,
    QaIncidentService,
    QaIncidentCollabService,
    QaTaskService,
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
    QaBugService,
    QaBugDetailService,
    QaBugKindService,
    QaCompletionService,
    QaIncidentService,
    QaIncidentCollabService,
    QaTaskService,
    QaTcHistoryService,
    QaTcService,
    QaTcCollabAccess,
    QaTcCollabServices,
    QaTcStoreService,
    QaTcLiveDocuments,
  ],
})
export class QaCaseModule {}
