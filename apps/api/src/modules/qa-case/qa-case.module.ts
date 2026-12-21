import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { QaCaseController } from '@/modules/qa-case/qa-case.controller.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import { QaTcController } from '@/modules/qa-case/qa-tc.controller.ts';
import { QaTcAccess } from '@/modules/qa-case/qa-tc-access.ts';
import { QaTcLockService } from '@/modules/qa-case/qa-tc-lock.service.ts';
import { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [QaCaseController, QaTcController],
  providers: [QaCaseService, QaTcAccess, QaTcService, QaTcLockService],
  exports: [QaCaseService, QaTcService],
})
export class QaCaseModule {}
