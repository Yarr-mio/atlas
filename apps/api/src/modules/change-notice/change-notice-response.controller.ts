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
import { ChangeNoticeResponseService } from '@/modules/change-notice/change-notice-response.service.ts';
import { RespondChangeNoticeDto } from '@/modules/change-notice/dto.ts';
import { InboxItemParamDto } from '@/modules/inbox/dto.ts';

/** 받은함에서 기획 변경에 답하기(CD-23): 확인함 · 반영함 · 일정 영향 있음 */
@Controller('workspaces/:ws/inbox')
@UseGuards(SessionGuard)
export class ChangeNoticeResponseController {
  private readonly responses: ChangeNoticeResponseService;

  constructor(
    @Inject(ChangeNoticeResponseService) responses: ChangeNoticeResponseService,
  ) {
    this.responses = responses;
  }

  @Post(':itemId/response')
  @HttpCode(HttpStatus.NO_CONTENT)
  respond(
    @CurrentSession() session: ActiveSession,
    @Param() params: InboxItemParamDto,
    @Body() body: RespondChangeNoticeDto,
  ): Promise<void> {
    return this.responses.respond(session.userId, params, body);
  }
}
