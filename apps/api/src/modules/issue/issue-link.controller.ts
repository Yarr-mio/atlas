import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  IssueLink,
  IssueLinkList,
  LinkedIssueList,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  AddIssueLinkDto,
  DevDocIssuesParamDto,
  IssueLinkParamDto,
  IssueParamDto,
} from '@/modules/issue/dto.ts';
import { IssueLinkService } from '@/modules/issue/issue-link.service.ts';

const PROJECT_PATH = 'workspaces/:ws/projects/:projectKey';

/** 이슈 연결(I-9): 목록 · 잇기 · 떼기, 개발 문서 쪽 역조회 */
@Controller(PROJECT_PATH)
@UseGuards(SessionGuard)
export class IssueLinkController {
  private readonly links: IssueLinkService;

  constructor(@Inject(IssueLinkService) links: IssueLinkService) {
    this.links = links;
  }

  @Get('issues/:number/links')
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueParamDto,
  ): Promise<IssueLinkList> {
    return this.links.list(session.userId, params);
  }

  @Post('issues/:number/links')
  add(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueParamDto,
    @Body() body: AddIssueLinkDto,
  ): Promise<IssueLink> {
    return this.links.add(session.userId, params, body);
  }

  @Delete('issues/:number/links/:linkId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueLinkParamDto,
  ): Promise<void> {
    return this.links.remove(session.userId, params);
  }

  @Get('dev-docs/:devDocId/issues')
  linkedIssues(
    @CurrentSession() session: ActiveSession,
    @Param() params: DevDocIssuesParamDto,
  ): Promise<LinkedIssueList> {
    return this.links.linkedIssues(session.userId, params);
  }
}
