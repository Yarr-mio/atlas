import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { IssueBoard, IssueDetail, IssueList } from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  CreateIssueDto,
  IssueBoardQueryDto,
  IssueListQueryDto,
  IssueParamDto,
  IssueProjectParamDto,
  MoveIssueDto,
  UpdateIssueDto,
} from '@/modules/issue/dto.ts';
import { IssueMoveService } from '@/modules/issue/issue-move.service.ts';
import { IssueQueryService } from '@/modules/issue/issue-query.service.ts';
import { IssueService } from '@/modules/issue/issue.service.ts';

/** 이슈(W13): 목록 · 보드 · 만들기 · 상세 · 고치기(version) · 옮기기 */
@Controller('workspaces/:ws/projects/:projectKey/issues')
@UseGuards(SessionGuard)
export class IssueController {
  private readonly issues: IssueService;
  private readonly queries: IssueQueryService;
  private readonly moves: IssueMoveService;

  constructor(
    @Inject(IssueService) issues: IssueService,
    @Inject(IssueQueryService) queries: IssueQueryService,
    @Inject(IssueMoveService) moves: IssueMoveService,
  ) {
    this.issues = issues;
    this.queries = queries;
    this.moves = moves;
  }

  @Get()
  list(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueProjectParamDto,
    @Query() query: IssueListQueryDto,
  ): Promise<IssueList> {
    return this.queries.list(session.userId, params, query);
  }

  @Get('board')
  board(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueProjectParamDto,
    @Query() query: IssueBoardQueryDto,
  ): Promise<IssueBoard> {
    return this.queries.board(session.userId, params, query);
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueProjectParamDto,
    @Body() body: CreateIssueDto,
  ): Promise<IssueDetail> {
    return this.issues.create(session.userId, params, body);
  }

  @Get(':number')
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueParamDto,
  ): Promise<IssueDetail> {
    return this.issues.get(session.userId, params);
  }

  @Patch(':number')
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueParamDto,
    @Body() body: UpdateIssueDto,
  ): Promise<IssueDetail> {
    return this.issues.update(session.userId, params, body);
  }

  @Post(':number/move')
  @HttpCode(HttpStatus.OK)
  move(
    @CurrentSession() session: ActiveSession,
    @Param() params: IssueParamDto,
    @Body() body: MoveIssueDto,
  ): Promise<IssueDetail> {
    return this.moves.move(session.userId, params, body);
  }
}
