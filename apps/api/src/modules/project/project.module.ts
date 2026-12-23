import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { PlanningApproverController } from '@/modules/project/planning-approver.controller.ts';
import { PlanningApproverService } from '@/modules/project/planning-approver.service.ts';
import { PlanningOwnerController } from '@/modules/project/planning-owner.controller.ts';
import { PlanningOwnerService } from '@/modules/project/planning-owner.service.ts';
import { ProjectController } from '@/modules/project/project.controller.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { RepositoryController } from '@/modules/project/repository.controller.ts';
import { RepositoryService } from '@/modules/project/repository.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [
    ProjectController,
    PlanningApproverController,
    PlanningOwnerController,
    RepositoryController,
  ],
  providers: [
    ProjectService,
    PlanningApproverService,
    PlanningOwnerService,
    RepositoryService,
  ],
  exports: [ProjectService, PlanningApproverService, RepositoryService],
})
export class ProjectModule {}
