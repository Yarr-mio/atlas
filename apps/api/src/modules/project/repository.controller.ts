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
import { RepositoryService } from '@/modules/project/repository.service.ts';

/** F09 · D10 프로젝트 레포(D-13) */
@Controller('workspaces/:ws/projects/:projectKey/repositories')
@UseGuards(SessionGuard)
export class RepositoryController {
  private readonly repositories: RepositoryService;

  constructor(@Inject(RepositoryService) repositories: RepositoryService) {
    this.repositories = repositories;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: ProjectParamDto,
  ): Promise<ProjectRepositoryList> {
    return { items: await this.repositories.list(session.userId, params) };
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
