import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { CommonDevDocController } from '@/modules/dev-doc/common-dev-doc.controller.ts';
import { CommonDevDocService } from '@/modules/dev-doc/common-dev-doc.service.ts';
import { DevBranchController } from '@/modules/dev-doc/dev-branch.controller.ts';
import { DevBranchEditController } from '@/modules/dev-doc/dev-branch-edit.controller.ts';
import { DevBranchEditService } from '@/modules/dev-doc/dev-branch-edit.service.ts';
import { DevDocFilterController } from '@/modules/dev-doc/dev-doc-filter.controller.ts';
import { DevDocFilterService } from '@/modules/dev-doc/dev-doc-filter.service.ts';
import { DevDocPropertiesController } from '@/modules/dev-doc/dev-doc-properties.controller.ts';
import { DevDocPropertiesService } from '@/modules/dev-doc/dev-doc-properties.service.ts';
import { DevDocExportController } from '@/modules/dev-doc/dev-doc-export.controller.ts';
import { DevDocExportService } from '@/modules/dev-doc/dev-doc-export.service.ts';
import { DevBranchService } from '@/modules/dev-doc/dev-branch.service.ts';
import { DevDocController } from '@/modules/dev-doc/dev-doc.controller.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { DevDocRenameService } from '@/modules/dev-doc/dev-doc-rename.service.ts';
import { DevDocService } from '@/modules/dev-doc/dev-doc.service.ts';
import { DevDocTreeService } from '@/modules/dev-doc/dev-doc-tree.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule],
  controllers: [
    DevBranchController,
    DevBranchEditController,
    DevDocController,
    DevDocPropertiesController,
    DevDocFilterController,
    CommonDevDocController,
    DevDocExportController,
  ],
  providers: [
    DevDocScope,
    DevBranchService,
    DevDocService,
    DevDocTreeService,
    CommonDevDocService,
    DevDocRenameService,
    DevBranchEditService,
    DevDocPropertiesService,
    DevDocFilterService,
    DevDocExportService,
  ],
  exports: [DevBranchService, DevDocService, DevDocScope],
})
export class DevDocModule {}
