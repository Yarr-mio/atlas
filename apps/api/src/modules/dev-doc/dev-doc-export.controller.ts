import {
  Controller,
  Get,
  Inject,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { DevDocExport } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { DevDocExportService } from '@/modules/dev-doc/dev-doc-export.service.ts';
import { DevDocExportQueryDto, DevDocParamDto } from '@/modules/dev-doc/dto.ts';

/** 개발 문서 Markdown 내보내기(D-11) */
@Controller('workspaces/:ws/projects/:projectKey/dev-docs/:devDocId')
@UseGuards(SessionGuard)
export class DevDocExportController {
  private readonly exports: DevDocExportService;

  constructor(@Inject(DevDocExportService) exports: DevDocExportService) {
    this.exports = exports;
  }

  @Get('export')
  export(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocParamDto,
    @Query() query: DevDocExportQueryDto,
  ): Promise<DevDocExport> {
    return this.exports.export(session.userId, params, query);
  }
}
