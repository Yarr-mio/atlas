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
import type { DevLinkList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevAssigneeService } from '@/modules/dev-link/dev-assignee.service.ts';
import { DevLinkService } from '@/modules/dev-link/dev-link.service.ts';
import {
  DevAssigneeParamDto,
  DevLinkQueryDto,
  SetDevAssigneeDto,
} from '@/modules/dev-link/dto.ts';
import { ProjectParamDto } from '@/modules/project/dto.ts';

/** 기획 문서 쪽: FR · 화면의 개발 담당과 연결된 개발 문서(CD-3 ~ CD-6) */
@Controller('workspaces/:ws/projects/:projectKey/dev-links')
@UseGuards(SessionGuard)
export class DevLinkController {
  private readonly links: DevLinkService;
  private readonly assignees: DevAssigneeService;

  constructor(
    @Inject(DevLinkService) links: DevLinkService,
    @Inject(DevAssigneeService) assignees: DevAssigneeService,
  ) {
    this.links = links;
    this.assignees = assignees;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Query() query: DevLinkQueryDto,
  ): Promise<DevLinkList> {
    return this.links.list(session.userId, params, query.documentId);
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
