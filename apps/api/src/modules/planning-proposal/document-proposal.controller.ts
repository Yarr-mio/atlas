import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DocumentRevertService } from '@/modules/document/document-revert.service.ts';
import { DocumentProposalService } from '@/modules/planning-proposal/document-proposal.service.ts';
import {
  DocumentProposalChangeParamDto,
  DocumentProposalParamDto,
  PlanningDocumentParamDto,
} from '@/modules/planning-proposal/dto.ts';

/** 기획 문서 에이전트 제안 검토(C14 · C14-1 · C20) · 바로 반영 변경 되돌리기 REST API */
@Controller(
  'workspaces/:ws/projects/:projectKey/documents/:documentId/proposals',
)
@UseGuards(SessionGuard)
export class DocumentProposalController {
  private readonly proposals: DocumentProposalService;
  private readonly reverts: DocumentRevertService;

  constructor(
    @Inject(DocumentProposalService) proposals: DocumentProposalService,
    @Inject(DocumentRevertService) reverts: DocumentRevertService,
  ) {
    this.proposals = proposals;
    this.reverts = reverts;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: PlanningDocumentParamDto,
  ) {
    return this.proposals.list(session.userId, params, { withDetail: true });
  }

  @Get('revertible-changes')
  listRevertibleChanges(
    @CurrentSession() session: ActiveSession,
    @Param() params: PlanningDocumentParamDto,
  ) {
    return this.reverts.listRevertibleChanges(session.userId, params);
  }

  @Post('changes/:changeId/revert')
  @HttpCode(HttpStatus.OK)
  revertChange(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentProposalChangeParamDto,
  ) {
    return this.reverts.revertChange(session.userId, {
      ws: params.ws,
      projectKey: params.projectKey,
      changeId: params.changeId,
      documentId: params.documentId,
    });
  }

  @Post(':proposalId/accept')
  @HttpCode(HttpStatus.OK)
  accept(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentProposalParamDto,
  ) {
    return this.proposals.accept(session.userId, params);
  }

  @Post(':proposalId/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentProposalParamDto,
  ) {
    return this.proposals.reject(session.userId, params);
  }
}
