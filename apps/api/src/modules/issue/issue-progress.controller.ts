import {
  Body,
  Controller,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { PostStatusUpdateResult } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import { IssueParamDto, PostStatusUpdateDto } from '@/modules/issue/dto.ts';
import { IssueProgressService } from '@/modules/issue/issue-progress.service.ts';

/** 진행 기록 남기기(E04 입력칸 · E05 인계, 읽기는 타임라인). 웹 입력은 start를 쓰지 않는다(MCP가 쓴다) */
@Controller('workspaces/:ws/projects/:projectKey/issues/:number/updates')
@UseGuards(SessionGuard)
export class IssueProgressController {
  private readonly progress: IssueProgressService;

  constructor(@Inject(IssueProgressService) progress: IssueProgressService) {
    this.progress = progress;
  }

  @Post()
  post(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueParamDto,
    @Body() body: PostStatusUpdateDto,
  ): Promise<PostStatusUpdateResult> {
    return this.progress.post(session.userId, params, body);
  }
}
