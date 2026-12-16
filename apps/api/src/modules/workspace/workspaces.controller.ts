import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { WorkspaceList, WorkspaceSummary } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateWorkspaceDto,
  UpdateWorkspaceDto,
  WorkspaceSlugParamDto,
} from '@/modules/workspace/dto.ts';
import { WorkspaceService } from '@/modules/workspace/workspace.service.ts';

/** 내 팀 목록(G01) · 팀 만들기(A04) · 팀 일반 설정(F04) */
@Controller('workspaces')
@UseGuards(SessionGuard)
export class WorkspacesController {
  private readonly workspaces: WorkspaceService;

  constructor(@Inject(WorkspaceService) workspaces: WorkspaceService) {
    this.workspaces = workspaces;
  }

  @Get()
  async list(@CurrentSession() session: ActiveSession): Promise<WorkspaceList> {
    return { items: await this.workspaces.listMine(session.userId) };
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Body() body: CreateWorkspaceDto,
  ): Promise<WorkspaceSummary> {
    return this.workspaces.create(session.userId, body);
  }

  @Get(':ws')
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<WorkspaceSummary> {
    return this.workspaces.summary(session.userId, params.ws);
  }

  @Patch(':ws')
  rename(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: UpdateWorkspaceDto,
  ): Promise<WorkspaceSummary> {
    return this.workspaces.rename(session.userId, params.ws, body);
  }
}
