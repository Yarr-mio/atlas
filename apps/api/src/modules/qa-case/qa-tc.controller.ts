import {
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  QaTcHistoryPage,
  QaTcRejectedChangeList,
  QaTcWorkbook,
} from '@polaris/schema';
import { QaTcRejectedChanges } from '@/modules/qa-case/qa-tc-rejected.ts';
import {
  QaTcAccess,
  WORKBOOK_NOT_FOUND,
} from '@/modules/qa-case/qa-tc-access.ts';
import { notFoundError } from '@/common/errors/app-error.ts';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  QaTcHistoryQueryDto,
  QaTcWorkbookParamDto,
} from '@/modules/qa-case/dto.ts';
import { QaTcHistoryService } from '@/modules/qa-case/qa-tc-history.service.ts';
import { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';

/** QA 건의 TC 통합 문서 조회, 생성, 수정 이력 */
@Controller(
  'workspaces/:ws/projects/:projectKey/qa-cases/:qaCaseId/tc-workbook',
)
@UseGuards(SessionGuard)
export class QaTcController {
  private readonly workbooks: QaTcService;
  private readonly history: QaTcHistoryService;
  private readonly rejected: QaTcRejectedChanges;
  private readonly access: QaTcAccess;

  constructor(
    @Inject(QaTcService) workbooks: QaTcService,
    @Inject(QaTcHistoryService) history: QaTcHistoryService,
    @Inject(QaTcRejectedChanges) rejected: QaTcRejectedChanges,
    @Inject(QaTcAccess) access: QaTcAccess,
  ) {
    this.workbooks = workbooks;
    this.history = history;
    this.rejected = rejected;
    this.access = access;
  }

  @Get()
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
  ): Promise<QaTcWorkbook> {
    return this.workbooks.get(session.userId, params);
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
  ): Promise<QaTcWorkbook> {
    return this.workbooks.create(session.userId, params);
  }

  @Get('history')
  historyList(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
    @Query() query: QaTcHistoryQueryDto,
  ): Promise<QaTcHistoryPage> {
    return this.history.list(session.userId, params, query);
  }

  @Get('rejected-changes')
  async rejectedChanges(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
  ): Promise<QaTcRejectedChangeList> {
    const { actor } = await this.access.scope(session.userId, params, false);
    const workbook = await this.access.tenant(actor).qaTcWorkbook.findFirst({
      where: { qaCaseId: params.qaCaseId },
      select: { id: true },
    });
    if (!workbook) {
      throw notFoundError(WORKBOOK_NOT_FOUND);
    }
    return {
      items: await this.rejected.list({
        workspaceId: actor.workspaceId,
        qaCaseId: params.qaCaseId,
      }),
    };
  }
}
