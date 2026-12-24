import {
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  DevDocHistory,
  RevertDocumentChangeResult,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocHistoryService } from '@/modules/dev-doc/dev-doc-history.service.ts';
import {
  DevDocHistoryChangeParamDto,
  DevDocParamDto,
} from '@/modules/dev-doc/dto.ts';
import { DocumentRevertService } from '@/modules/document/document-revert.service.ts';

/** 개발 문서 오른쪽 패널 이력 탭(D02) */
@Controller('workspaces/:ws/projects/:projectKey/dev-docs/:devDocId')
@UseGuards(SessionGuard)
export class DevDocHistoryController {
  private readonly history: DevDocHistoryService;
  private readonly reverts: DocumentRevertService;

  constructor(
    @Inject(DevDocHistoryService) history: DevDocHistoryService,
    @Inject(DocumentRevertService) reverts: DocumentRevertService,
  ) {
    this.history = history;
    this.reverts = reverts;
  }

  @Get('history')
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
  ): Promise<DevDocHistory> {
    return this.history.list(session.userId, params);
  }

  @Post('history/:changeId/revert')
  revert(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocHistoryChangeParamDto,
  ): Promise<RevertDocumentChangeResult> {
    return this.reverts.revertChange(session.userId, {
      ws: params.ws,
      projectKey: params.projectKey,
      devDocId: params.devDocId,
      changeId: params.changeId,
    });
  }
}
