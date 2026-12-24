import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  QaIncident,
  QaIncidentDetail,
  QaIncidentList,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateQaIncidentDto,
  QaIncidentProjectParamDto,
  QaIncidentSeqParamDto,
} from '@/modules/qa-case/dto.ts';
import { QaIncidentService } from '@/modules/qa-case/qa-incident.service.ts';

/** 프로젝트 안 장애 리포트 목록, 조회, 만들기 */
@Controller('workspaces/:ws/projects/:projectKey/qa-incidents')
@UseGuards(SessionGuard)
export class QaIncidentController {
  private readonly incidents: QaIncidentService;

  constructor(@Inject(QaIncidentService) incidents: QaIncidentService) {
    this.incidents = incidents;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaIncidentProjectParamDto,
  ): Promise<QaIncidentList> {
    return { items: await this.incidents.list(session.userId, params) };
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaIncidentProjectParamDto,
    @Body() body: CreateQaIncidentDto,
  ): Promise<QaIncident> {
    return this.incidents.create(session.userId, params, body);
  }

  @Get('by-seq/:seq')
  getBySeq(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaIncidentSeqParamDto,
  ): Promise<QaIncidentDetail> {
    return this.incidents.getBySeq(session.userId, params);
  }
}
