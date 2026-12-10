import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectController } from '@/modules/project/project.controller.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceAccess } from '@/modules/project/workspace-access.service.ts';

@Module({
  imports: [AuthModule],
  controllers: [ProjectController],
  providers: [ProjectService, WorkspaceAccess],
})
export class ProjectModule {}
