import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { DevDocHead, DevDocTree } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocService } from '@/modules/dev-doc/dev-doc.service.ts';
import { DevDocTreeService } from '@/modules/dev-doc/dev-doc-tree.service.ts';
import {
  CreateDevDocDto,
  DevDocParamDto,
  DevDocProjectParamDto,
} from '@/modules/dev-doc/dto.ts';

/** D03 새 문서 · D04 사이드바 트리 · 문서 머리 */
@Controller('workspaces/:ws/projects/:projectKey/dev-docs')
@UseGuards(SessionGuard)
export class DevDocController {
  private readonly docs: DevDocService;
  private readonly trees: DevDocTreeService;

  constructor(
    @Inject(DevDocService) docs: DevDocService,
    @Inject(DevDocTreeService) trees: DevDocTreeService,
  ) {
    this.docs = docs;
    this.trees = trees;
  }

  @Get('tree')
  tree(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocProjectParamDto,
  ): Promise<DevDocTree> {
    return this.trees.tree(session.userId, params);
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocProjectParamDto,
    @Body() body: CreateDevDocDto,
  ): Promise<DevDocHead> {
    return this.docs.create(session.userId, params, body);
  }

  @Get(':devDocId')
  head(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
  ): Promise<DevDocHead> {
    return this.docs.head(session.userId, params);
  }
}
