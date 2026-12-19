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
  UseGuards,
} from '@nestjs/common';
import type { VersionList, VersionStatus } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateVersionTagDto,
  DocumentVersionParamDto,
  UpdateVersionNoteDto,
  VersionParamDto,
} from '@/modules/version/dto.ts';
import { VersionService } from '@/modules/version/version.service.ts';

/** 기획 문서 버전 상태 · 목록 · 태그 달기 · 변경 노트 수정(CD-11 ~ CD-15 · CD-26 · CD-28) */
@Controller('workspaces/:ws/projects/:projectKey/documents/:documentId')
@UseGuards(SessionGuard)
export class VersionController {
  private readonly versions: VersionService;

  constructor(@Inject(VersionService) versions: VersionService) {
    this.versions = versions;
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
    return this.versions.tag(session.userId, params, body);
  }
}
