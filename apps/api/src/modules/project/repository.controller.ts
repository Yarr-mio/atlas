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
import type { ProjectRepository, ProjectRepositoryList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateRepositoryDto,
  ProjectParamDto,
  RepositoryParamDto,
  UpdateRepositoryDto,
} from '@/modules/project/dto.ts';
import { RepositoryListService } from '@/modules/project/repository-list.service.ts';
import { RepositoryService } from '@/modules/project/repository.service.ts';

/** F09 · D10 프로젝트 레포(D-13) */
@Controller('workspaces/:ws/projects/:projectKey/repositories')
@UseGuards(SessionGuard)
export class RepositoryController {
  private readonly repositories: RepositoryService;
  private readonly lists: RepositoryListService;

  constructor(
    @Inject(RepositoryService) repositories: RepositoryService,
    @Inject(RepositoryListService) lists: RepositoryListService,
  ) {
    this.repositories = repositories;
    this.lists = lists;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<ProjectRepositoryList> {
    return this.lists.list(session.userId, params);
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
    @Body() body: CreateRepositoryDto,
  ): Promise<ProjectRepository> {
    return this.repositories.create(session.userId, params, body);
  }

  @Patch(':repositoryId')
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: RepositoryParamDto,
    @Body() body: UpdateRepositoryDto,
  ): Promise<ProjectRepository> {
    return this.repositories.update(session.userId, params, body);
  }

  @Delete(':repositoryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: RepositoryParamDto,
  ): Promise<void> {
    return this.repositories.remove(session.userId, params);
  }
}
