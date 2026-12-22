import {
  Body,
  Controller,
  Inject,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { DevDocHead, RenameDevDocResult } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { CommonDevDocService } from '@/modules/dev-doc/common-dev-doc.service.ts';
import { DevDocRenameService } from '@/modules/dev-doc/dev-doc-rename.service.ts';
import {
  CreateCommonDevDocDto,
  DevDocParamDto,
  DevDocProjectParamDto,
  RenameDevDocDto,
} from '@/modules/dev-doc/dto.ts';

/** 공통 자유 문서 만들기(D16) · 이름 바꾸기(고정 문서는 거부, CM-1) */
@Controller('workspaces/:ws/projects/:projectKey/dev-docs')
@UseGuards(SessionGuard)
export class CommonDevDocController {
  private readonly common: CommonDevDocService;
  private readonly renames: DevDocRenameService;

  constructor(
    @Inject(CommonDevDocService) common: CommonDevDocService,
    @Inject(DevDocRenameService) renames: DevDocRenameService,
  ) {
    this.common = common;
    this.renames = renames;
  }

  @Post('common')
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocProjectParamDto,
    @Body() body: CreateCommonDevDocDto,
  ): Promise<DevDocHead> {
    return this.common.create(session.userId, params, body);
  }

  @Patch(':devDocId')
  rename(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
    @Body() body: RenameDevDocDto,
  ): Promise<RenameDevDocResult> {
    return this.renames.rename(session.userId, params, body);
  }
}
