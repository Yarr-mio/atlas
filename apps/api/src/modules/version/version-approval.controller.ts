import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  RevokeVersionApprovalDto,
  VersionParamDto,
} from '@/modules/version/dto.ts';
import { VersionApprovalService } from '@/modules/version/version-approval.service.ts';

/** 버전 승인 · 승인 취소(CD-32 · CD-33) */
@Controller(
  'workspaces/:ws/projects/:projectKey/documents/:documentId/versions/:versionId',
)
@UseGuards(SessionGuard)
export class VersionApprovalController {
  private readonly approvals: VersionApprovalService;

  constructor(
    @Inject(VersionApprovalService) approvals: VersionApprovalService,
  ) {
    this.approvals = approvals;
  }

  @Post('approve')
  @HttpCode(HttpStatus.NO_CONTENT)
  approve(
    @CurrentSession() session: ActiveSession,
    @Param() params: VersionParamDto,
  ): Promise<void> {
    return this.approvals.approve(session.userId, params);
  }

  @Post('revoke-approval')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @CurrentSession() session: ActiveSession,
    @Param() params: VersionParamDto,
    @Body() body: RevokeVersionApprovalDto,
  ): Promise<void> {
    return this.approvals.revoke(session.userId, params, body);
  }
}
