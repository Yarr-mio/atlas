import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { QaCase, QaCaseList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateQaCaseDto,
  QaCaseListQueryDto,
  QaCaseParamDto,
  QaCaseProjectParamDto,
  QaCaseSeqParamDto,
  UpdateQaCaseDto,
} from '@/modules/qa-case/dto.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';

/** 프로젝트 안 QA 건 목록/생성/상세/수정 */
@Controller('workspaces/:ws/projects/:projectKey/qa-cases')
@UseGuards(SessionGuard)
export class QaCaseController {
  private readonly qaCases: QaCaseService;

  constructor(@Inject(QaCaseService) qaCases: QaCaseService) {
    this.qaCases = qaCases;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseProjectParamDto,
    @Query() query: QaCaseListQueryDto,
  ): Promise<QaCaseList> {
    return {
      items: await this.qaCases.list(
        session.userId,
        params.ws,
        params.projectKey,
        query,
      ),
    };
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseProjectParamDto,
    @Body() body: CreateQaCaseDto,
  ): Promise<QaCase> {
    return this.qaCases.create(
      session.userId,
      params.ws,
      params.projectKey,
      body,
    );
  }

  @Get('by-seq/:seq')
  getBySeq(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseSeqParamDto,
  ): Promise<QaCase> {
    return this.qaCases.getBySeq(
      session.userId,
      params.ws,
      params.projectKey,
      params.seq,
    );
  }

  @Get(':qaCaseId')
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseParamDto,
  ): Promise<QaCase> {
    return this.qaCases.get(session.userId, params);
  }

  @Patch(':qaCaseId')
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaCaseParamDto,
    @Body() body: UpdateQaCaseDto,
  ): Promise<QaCase> {
    return this.qaCases.update(session.userId, params, body);
  }
}
