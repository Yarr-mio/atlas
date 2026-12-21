import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { InboxCount, InboxList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { InboxItemParamDto, InboxListQueryDto } from '@/modules/inbox/dto.ts';
import { InboxService } from '@/modules/inbox/inbox.service.ts';
import { WorkspaceSlugParamDto } from '@/modules/workspace/dto.ts';

/** 나에게 온 요청(C17): 목록 · 미해결 수 · 해결 */
@Controller('workspaces/:ws/inbox')
@UseGuards(SessionGuard)
export class InboxController {
  private readonly inbox: InboxService;

  constructor(@Inject(InboxService) inbox: InboxService) {
    this.inbox = inbox;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
    @Query() query: InboxListQueryDto,
  ): Promise<InboxList> {
    return this.inbox.list(session.userId, params.ws, query);
  }

  @Get('count')
  count(
    @CurrentSession() session: ActiveSession,
    @Param() params: WorkspaceSlugParamDto,
  ): Promise<InboxCount> {
    return this.inbox.count(session.userId, params.ws);
  }

  @Post(':itemId/resolve')
  @HttpCode(HttpStatus.NO_CONTENT)
  resolve(
    @CurrentSession() session: ActiveSession,
    @Param() params: InboxItemParamDto,
  ): Promise<void> {
    return this.inbox.resolve(session.userId, params);
  }
}
