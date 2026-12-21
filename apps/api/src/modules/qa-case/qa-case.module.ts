import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { QaCaseController } from '@/modules/qa-case/qa-case.controller.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [QaCaseController],
  providers: [QaCaseService],
  exports: [QaCaseService],
})
export class QaCaseModule {}
