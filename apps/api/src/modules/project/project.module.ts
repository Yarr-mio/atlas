import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { ProjectController } from '@/modules/project/project.controller.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [ProjectController],
  providers: [ProjectService],
  exports: [ProjectService],
})
export class ProjectModule {}
