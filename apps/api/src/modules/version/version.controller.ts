import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  VersionCompare,
  VersionList,
  VersionStatus,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateVersionTagDto,
  DocumentVersionParamDto,
  RestoreVersionDto,
  UpdateVersionNoteDto,
  VersionCompareQueryDto,
  VersionParamDto,
} from '@/modules/version/dto.ts';
import { VersionRestoreService } from '@/modules/version/version-restore.service.ts';
import { VersionTagService } from '@/modules/version/version-tag.service.ts';
import { VersionService } from '@/modules/version/version.service.ts';

/** 기획 문서 버전 상태 · 목록 · 비교 · 태그 달기 · 복원 · 변경 노트 수정(CD-11 ~ CD-16 · CD-26 · CD-28) */
@Controller('workspaces/:ws/projects/:projectKey/documents/:documentId')
@UseGuards(SessionGuard)
export class VersionController {
  private readonly versions: VersionService;
  private readonly restores: VersionRestoreService;
  private readonly tags: VersionTagService;

  constructor(
    @Inject(VersionService) versions: VersionService,
    @Inject(VersionRestoreService) restores: VersionRestoreService,
    @Inject(VersionTagService) tags: VersionTagService,
  ) {
    this.versions = versions;
    this.restores = restores;
    this.tags = tags;
  }

  @Get('version-status')
  status(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentVersionParamDto,
  ): Promise<VersionStatus> {
    return this.versions.status(session.userId, params);
  }

  @Get('versions')
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentVersionParamDto,
  ): Promise<VersionList> {
    return this.versions.list(session.userId, params);
  }

  @Get('version-compare')
  compare(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentVersionParamDto,
    @Query() query: VersionCompareQueryDto,
  ): Promise<VersionCompare> {
    return this.versions.compare(session.userId, params, query);
  }

  @Patch('versions/:versionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  editNote(
    @CurrentSession() session: ActiveSession,
    @Param() params: VersionParamDto,
    @Body() body: UpdateVersionNoteDto,
  ): Promise<void> {
    return this.versions.editNote(session.userId, params, body);
  }

  @Post('versions')
  tag(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentVersionParamDto,
    @Body() body: CreateVersionTagDto,
  ): Promise<VersionStatus> {
    return this.tags.tag(session.userId, params, body);
  }

  @Post('versions/:versionId/restore')
  @HttpCode(HttpStatus.OK)
  restore(
    @CurrentSession() session: ActiveSession,
    @Param() params: VersionParamDto,
    @Body() body: RestoreVersionDto,
  ): Promise<VersionStatus> {
    return this.restores.restore(session.userId, params, body);
  }
}
