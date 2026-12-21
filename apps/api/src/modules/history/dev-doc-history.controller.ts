import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import type { DevDocHistory } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocParamDto } from '@/modules/dev-doc/dto.ts';
import { DevDocHistoryService } from '@/modules/history/dev-doc-history.service.ts';

/** 개발 문서 오른쪽 패널 이력 탭(D02) */
@Controller('workspaces/:ws/projects/:projectKey/dev-docs/:devDocId')
@UseGuards(SessionGuard)
export class DevDocHistoryController {
  private readonly history: DevDocHistoryService;

  constructor(@Inject(DevDocHistoryService) history: DevDocHistoryService) {
    this.history = history;
  }

  @Get('history')
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
  ): Promise<DevDocHistory> {
    return this.history.list(session.userId, params);
  }
}
