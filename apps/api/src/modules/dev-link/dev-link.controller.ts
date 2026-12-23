import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { DevLinkList, PlanningSuggestionList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevAssigneeService } from '@/modules/dev-link/dev-assignee.service.ts';
import { DevLinkService } from '@/modules/dev-link/dev-link.service.ts';
import {
  DevAssigneeParamDto,
  DevLinkQueryDto,
  PlanningSuggestionQueryDto,
  SetDevAssigneeDto,
} from '@/modules/dev-link/dto.ts';
import { PlanningSuggestionService } from '@/modules/dev-link/planning-suggestion.service.ts';
import { ProjectParamDto } from '@/modules/project/dto.ts';

/** 기획 문서 쪽: FR · 화면의 개발 담당과 연결된 개발 문서(CD-3 ~ CD-6) */
@Controller('workspaces/:ws/projects/:projectKey/dev-links')
@UseGuards(SessionGuard)
export class DevLinkController {
  private readonly links: DevLinkService;
  private readonly assignees: DevAssigneeService;
  private readonly suggestions: PlanningSuggestionService;

  constructor(
    @Inject(DevLinkService) links: DevLinkService,
    @Inject(DevAssigneeService) assignees: DevAssigneeService,
    @Inject(PlanningSuggestionService) suggestions: PlanningSuggestionService,
  ) {
    this.links = links;
    this.assignees = assignees;
    this.suggestions = suggestions;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Query() query: DevLinkQueryDto,
  ): Promise<DevLinkList> {
    return this.links.list(session.userId, params, query.documentId);
  }

  /** 새 개발 문서를 만들기 전에 보일 기획 연결 후보(D-17) */
  @Get('suggestions')
  suggest(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Query() query: PlanningSuggestionQueryDto,
  ): Promise<PlanningSuggestionList> {
    return this.suggestions.suggest(session.userId, params, query);
  }

  @Put(':documentId/items/:itemKey/assignee')
  @HttpCode(HttpStatus.NO_CONTENT)
  setAssignee(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevAssigneeParamDto,
    @Body() body: SetDevAssigneeDto,
  ): Promise<void> {
    return this.assignees.set(session.userId, params, body.userId);
  }
}
