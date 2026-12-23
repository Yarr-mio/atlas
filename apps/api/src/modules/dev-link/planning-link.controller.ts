import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { PlanningLinkList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocParamDto } from '@/modules/dev-doc/dto.ts';
import { PlanningLinkDto } from '@/modules/dev-link/dto.ts';
import { PlanningLinkService } from '@/modules/dev-link/planning-link.service.ts';

/** 개발 문서 쪽: 이 문서로 이어진 기획 항목과 연결 · 해제(D01 속성 패널) */
@Controller(
  'workspaces/:ws/projects/:projectKey/dev-docs/:devDocId/planning-links',
)
@UseGuards(SessionGuard)
export class PlanningLinkController {
  private readonly links: PlanningLinkService;

  constructor(@Inject(PlanningLinkService) links: PlanningLinkService) {
    this.links = links;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
  ): Promise<PlanningLinkList> {
    return this.links.list(session.userId, params);
  }

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  link(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
    @Body() body: PlanningLinkDto,
  ): Promise<void> {
    return this.links.link(session.userId, params, body);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  unlink(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
    @Body() body: PlanningLinkDto,
  ): Promise<void> {
    return this.links.unlink(session.userId, params, body);
  }
}
