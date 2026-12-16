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
import type {
  PlanningDocumentList,
  Project,
  ProjectList,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateProjectDto,
  ProjectParamDto,
  UpdateProjectDto,
} from '@/modules/project/dto.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { WorkspaceSlugParamDto } from '@/modules/workspace/dto.ts';

/** 팀(slug) 아래 프로젝트 */
@Controller('workspaces/:ws/projects')
@UseGuards(SessionGuard)
export class ProjectController {
  private readonly projects: ProjectService;

  constructor(@Inject(ProjectService) projects: ProjectService) {
    this.projects = projects;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<ProjectList> {
    return { items: await this.projects.list(session.userId, params.ws) };
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Body() body: CreateProjectDto,
  ): Promise<Project> {
    return this.projects.create(session.userId, params.ws, body);
  }

  @Get(':projectKey')
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<Project> {
    return this.projects.get(session.userId, params.ws, params.projectKey);
  }

  @Patch(':projectKey')
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Body() body: UpdateProjectDto,
  ): Promise<Project> {
    return this.projects.update(
      session.userId,
      params.ws,
      params.projectKey,
      body,
    );
  }

  @Delete(':projectKey')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<void> {
    return this.projects.remove(session.userId, params.ws, params.projectKey);
  }

  @Get(':projectKey/planning-documents')
  async planningDocuments(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<PlanningDocumentList> {
    return {
      items: await this.projects.planningDocuments(
        session.userId,
        params.ws,
        params.projectKey,
      ),
    };
  }
}
