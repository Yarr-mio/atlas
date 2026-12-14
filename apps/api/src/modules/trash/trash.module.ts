import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { TrashCleanup } from '@/modules/trash/trash-cleanup.service.ts';
import { TrashExpiry } from '@/modules/trash/trash-expiry.service.ts';
import { TrashSteps } from '@/modules/trash/trash-steps.service.ts';
import { TrashController } from '@/modules/trash/trash.controller.ts';
import { TrashService } from '@/modules/trash/trash.service.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** 휴지통 틀. 대상 모듈(W11 · W13)은 이 모듈을 import해 TrashTargets에 등록한다 */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [TrashController],
  providers: [
    TrashTargets,
    TrashSteps,
    TrashService,
    TrashExpiry,
    TrashCleanup,
  ],
  exports: [TrashTargets],
})
export class TrashModule {}
