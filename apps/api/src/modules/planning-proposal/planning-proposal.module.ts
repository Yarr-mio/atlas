import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';
import { DocumentLinkWriteService } from '@/modules/planning-proposal/document-link-write.service.ts';
import { DocumentProposalController } from '@/modules/planning-proposal/document-proposal.controller.ts';
import { DocumentProposalService } from '@/modules/planning-proposal/document-proposal.service.ts';
import { PlanningAgentWriteService } from '@/modules/planning-proposal/planning-agent-write.service.ts';
import {
  PlanningLive,
  PlanningScope,
} from '@/modules/planning-proposal/planning-runtime.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule, DocumentModule],
  controllers: [DocumentProposalController],
  providers: [
    PlanningScope,
    PlanningLive,
    PlanningAgentWriteService,
    DocumentProposalService,
    DocumentLinkWriteService,
  ],
  exports: [
    PlanningAgentWriteService,
    DocumentProposalService,
    DocumentLinkWriteService,
  ],
})
export class PlanningProposalModule {}
