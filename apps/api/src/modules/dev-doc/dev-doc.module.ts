import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DevBranchController } from '@/modules/dev-doc/dev-branch.controller.ts';
import { DevBranchService } from '@/modules/dev-doc/dev-branch.service.ts';
import { DevDocController } from '@/modules/dev-doc/dev-doc.controller.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { DevDocService } from '@/modules/dev-doc/dev-doc.service.ts';
import { DevDocTreeService } from '@/modules/dev-doc/dev-doc-tree.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [DevBranchController, DevDocController],
  providers: [DevDocScope, DevBranchService, DevDocService, DevDocTreeService],
  exports: [DevBranchService, DevDocService],
})
export class DevDocModule {}
