import {
  Controller,
  Get,
  Inject,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  NoticeRecipients,
  NoticeRecipientsQuery,
  VersionNoticeList,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { ChangeNoticeService } from '@/modules/change-notice/change-notice.service.ts';
import { NoticeRecipientsQueryDto } from '@/modules/change-notice/dto.ts';
import {
  DocumentVersionParamDto,
  VersionParamDto,
} from '@/modules/version/dto.ts';

/** 알림 받을 사람 미리 보기(CD-25)와 버전의 응답 목록(CD-24) */
@Controller('workspaces/:ws/projects/:projectKey/documents/:documentId')
@UseGuards(SessionGuard)
export class ChangeNoticeController {
  private readonly notices: ChangeNoticeService;

  constructor(@Inject(ChangeNoticeService) notices: ChangeNoticeService) {
    this.notices = notices;
  }

  @Get('notice-recipients')
  recipients(
    @CurrentSession() session: ActiveSession,
    @Param() params: DocumentVersionParamDto,
    @Query() query: NoticeRecipientsQueryDto,
  ): Promise<NoticeRecipients> {
    return this.notices.recipients(
      session.userId,
      params,
      query as NoticeRecipientsQuery,
    );
  }

  @Get('versions/:versionId/notices')
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: VersionParamDto,
  ): Promise<VersionNoticeList> {
    return this.notices.list(session.userId, params);
  }
}
