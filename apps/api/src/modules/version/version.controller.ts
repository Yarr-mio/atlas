import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { VersionStatus } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateVersionTagDto,
  DocumentVersionParamDto,
} from '@/modules/version/dto.ts';
import { VersionService } from '@/modules/version/version.service.ts';

/** 기획 문서 버전 상태 · 태그 달기(CD-11 ~ CD-15) */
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

  @Post('versions')
  tag(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentVersionParamDto,
    @Body() body: CreateVersionTagDto,
  ): Promise<VersionStatus> {
    return this.versions.tag(session.userId, params, body);
  }
}
