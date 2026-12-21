import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { QaTcLockGrant, QaTcVersion, QaTcWorkbook } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  AcquireQaTcLockDto,
  PatchQaTcWorkbookDto,
  QaTcLockTokenDto,
  QaTcWorkbookParamDto,
} from '@/modules/qa-case/dto.ts';
import { QaTcLockService } from '@/modules/qa-case/qa-tc-lock.service.ts';
import { QaTcService } from '@/modules/qa-case/qa-tc.service.ts';

/** QA 건의 TC 통합 문서와 편집 잠금 */
@Controller(
  'workspaces/:ws/projects/:projectKey/qa-cases/:qaCaseId/tc-workbook',
)
@UseGuards(SessionGuard)
export class QaTcController {
  private readonly workbooks: QaTcService;
  private readonly locks: QaTcLockService;

  constructor(
    @Inject(QaTcService) workbooks: QaTcService,
    @Inject(QaTcLockService) locks: QaTcLockService,
  ) {
    this.workbooks = workbooks;
    this.locks = locks;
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

  @Patch()
  patch(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
    @Body() body: PatchQaTcWorkbookDto,
  ): Promise<QaTcVersion> {
    return this.workbooks.patch(session.userId, params, body);
  }

  @Post('lock')
  @HttpCode(HttpStatus.OK)
  acquire(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
    @Body() body: AcquireQaTcLockDto,
  ): Promise<QaTcLockGrant> {
    return this.locks.acquireLock(session.userId, params, body);
  }

  @Post('lock/heartbeat')
  @HttpCode(HttpStatus.OK)
  heartbeat(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
    @Body() body: QaTcLockTokenDto,
  ): Promise<QaTcLockGrant> {
    return this.locks.heartbeat(session.userId, params, body);
  }

  @Delete('lock')
  @HttpCode(HttpStatus.NO_CONTENT)
  release(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaTcWorkbookParamDto,
    @Body() body: QaTcLockTokenDto,
  ): Promise<void> {
    return this.locks.releaseLock(session.userId, params, body);
  }
}
