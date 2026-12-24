import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { GitHubAppModule } from '@/modules/github/github-app.module.ts';
import { PlanningApproverController } from '@/modules/project/planning-approver.controller.ts';
import { PlanningApproverService } from '@/modules/project/planning-approver.service.ts';
import { PlanningOwnerController } from '@/modules/project/planning-owner.controller.ts';
import { PlanningOwnerService } from '@/modules/project/planning-owner.service.ts';
import { ProjectController } from '@/modules/project/project.controller.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { RepositoryController } from '@/modules/project/repository.controller.ts';
import { RepositoryListService } from '@/modules/project/repository-list.service.ts';
import { RepositoryService } from '@/modules/project/repository.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, GitHubAppModule],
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
    RepositoryListService,
  ],
  exports: [ProjectService, PlanningApproverService, RepositoryService],
})
export class ProjectModule {}
