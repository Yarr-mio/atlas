import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { PlanningApproverList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  PlanningApproverParamDto,
  ProjectParamDto,
} from '@/modules/project/dto.ts';
import { PlanningApproverService } from '@/modules/project/planning-approver.service.ts';

/** F08 기획 문서 승인자(CD-31) */
@Controller('workspaces/:ws/projects/:projectKey/planning-approvers')
@UseGuards(SessionGuard)
export class PlanningApproverController {
  private readonly approvers: PlanningApproverService;

  constructor(
    @Inject(PlanningApproverService) approvers: PlanningApproverService,
  ) {
    this.approvers = approvers;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<PlanningApproverList> {
    return { items: await this.approvers.list(session.userId, params) };
  }

  @Put(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  add(
    @CurrentSession() session: ActiveSession,
    @Param() params: PlanningApproverParamDto,
  ): Promise<void> {
    return this.approvers.add(session.userId, params);
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: PlanningApproverParamDto,
  ): Promise<void> {
    return this.approvers.remove(session.userId, params);
  }
}
