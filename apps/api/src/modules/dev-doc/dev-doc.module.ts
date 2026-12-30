import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { CommonDevDocController } from '@/modules/dev-doc/common-dev-doc.controller.ts';
import { CommonDevDocService } from '@/modules/dev-doc/common-dev-doc.service.ts';
import { DevBranchController } from '@/modules/dev-doc/dev-branch.controller.ts';
import { DevBranchEditController } from '@/modules/dev-doc/dev-branch-edit.controller.ts';
import { DevBranchEditService } from '@/modules/dev-doc/dev-branch-edit.service.ts';
import { DevDocAgentWriteService } from '@/modules/dev-doc/dev-doc-agent-write.service.ts';
import { DevDocFilterController } from '@/modules/dev-doc/dev-doc-filter.controller.ts';
import { DevDocFilterService } from '@/modules/dev-doc/dev-doc-filter.service.ts';
import { DevDocPropertiesController } from '@/modules/dev-doc/dev-doc-properties.controller.ts';
import { DevDocPropertiesService } from '@/modules/dev-doc/dev-doc-properties.service.ts';
import { DevDocHistoryController } from '@/modules/dev-doc/dev-doc-history.controller.ts';
import { DevDocHistoryService } from '@/modules/dev-doc/dev-doc-history.service.ts';
import { DevDocExportController } from '@/modules/dev-doc/dev-doc-export.controller.ts';
import { DevDocExportService } from '@/modules/dev-doc/dev-doc-export.service.ts';
import { DevBranchService } from '@/modules/dev-doc/dev-branch.service.ts';
import { DevDocController } from '@/modules/dev-doc/dev-doc.controller.ts';
import { DevDocLinkController } from '@/modules/dev-doc/dev-doc-link.controller.ts';
import { DevDocLinkRenameService } from '@/modules/dev-doc/dev-doc-link-rename.service.ts';
import { FixedDocAgentWriteService } from '@/modules/dev-doc/fixed-doc-agent-write.service.ts';
import { FixedDocReadService } from '@/modules/dev-doc/fixed-doc-read.service.ts';
import { WikilinkNamesController } from '@/modules/dev-doc/wikilink-names.controller.ts';
import { WikilinkNamesService } from '@/modules/dev-doc/wikilink-names.service.ts';
import { DevDocLinkService } from '@/modules/dev-doc/dev-doc-link.service.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';
import { DevDocReadService } from '@/modules/dev-doc/dev-doc-read.service.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import { DevDocRenameService } from '@/modules/dev-doc/dev-doc-rename.service.ts';
import { DevDocService } from '@/modules/dev-doc/dev-doc.service.ts';
import { DevDocTreeService } from '@/modules/dev-doc/dev-doc-tree.service.ts';
import { DevDocPendingLinks } from '@/modules/dev-doc/dev-doc-pending-links.ts';
import { DevDocTrashTarget } from '@/modules/dev-doc/dev-doc-trash-target.ts';
import { GitHubAppModule } from '@/modules/github/github-app.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { TrashModule } from '@/modules/trash/trash.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [
    AuthModule,
    WorkspaceModule,
    ProjectModule,
    DocumentModule,
    TrashModule,
    GitHubAppModule,
  ],
  controllers: [
    DevBranchController,
    DevBranchEditController,
    DevDocController,
    DevDocPropertiesController,
    DevDocFilterController,
    CommonDevDocController,
    DevDocExportController,
    DevDocHistoryController,
    DevDocLinkController,
    WikilinkNamesController,
  ],
  providers: [
    DevDocScope,
    DevDocAgentWriteService,
    FixedDocAgentWriteService,
    DevBranchService,
    DevDocService,
    DevDocTreeService,
    CommonDevDocService,
    DevDocRenameService,
    DevBranchEditService,
    DevDocPropertiesService,
    DevDocFilterService,
    DevDocExportService,
    DevDocHistoryService,
    DevDocLinkService,
    DevDocLinkRenameService,
    DevDocPendingLinks,
    DevDocReadService,
    DevDocTrashTarget,
    FixedDocReadService,
    WikilinkNamesService,
  ],
  exports: [
    DevDocScope,
    DevDocAgentWriteService,
    FixedDocAgentWriteService,
    CommonDevDocService,
    DevBranchService,
    DevDocService,
    DevDocTreeService,
    DevDocExportService,
    DevDocPropertiesService,
    DevDocLinkService,
    DevDocLinkRenameService,
    DevDocReadService,
    FixedDocReadService,
  ],
})
export class DevDocModule {}
