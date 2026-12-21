import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { PlanningApproverController } from '@/modules/project/planning-approver.controller.ts';
import { PlanningApproverService } from '@/modules/project/planning-approver.service.ts';
import { ProjectController } from '@/modules/project/project.controller.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [ProjectController, PlanningApproverController],
  providers: [ProjectService, PlanningApproverService],
  exports: [ProjectService, PlanningApproverService],
})
export class ProjectModule {}
