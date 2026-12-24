import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  CreateQaBugInput,
  QaBugAssigneeOptions,
  QaBugDetail,
  QaBugList,
  QaBugReport,
  ReverifyQaBugInput,
  SupplementQaBugInput,
  UpdateQaBugInput,
} from '@polaris/schema';
import { CurrentSession, SessionGuard } from '@/modules/auth/session.guard.ts';
import type { ActiveSession } from '@/modules/auth/session.service.ts';
import {
  AssignQaBugDto,
  CommentQaBugDto,
  CreateQaBugDto,
  FixQaBugDto,
  FollowUpDocsQaBugDto,
  HoldQaBugDto,
  NeedsReproQaBugDto,
  QaBugListQueryDto,
  QaBugParamDto,
  QaBugProjectParamDto,
  QaBugSeqParamDto,
  ReassignQaBugDto,
  ReverifyQaBugDto,
  StartFixQaBugDto,
  SupplementQaBugDto,
  UpdateQaBugDto,
  UrgentActionQaBugDto,
} from '@/modules/qa-case/dto.ts';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import { QaBugKindService } from '@/modules/qa-case/qa-bug-kind.service.ts';
import { QaBugService } from '@/modules/qa-case/qa-bug.service.ts';

/** 프로젝트 안 버그 리포트 목록, 조회, 작성, 상세 작업 */
@Controller('workspaces/:ws/projects/:projectKey/qa-bugs')
@UseGuards(SessionGuard)
export class QaBugController {
  private readonly bugs: QaBugService;
  private readonly detail: QaBugDetailService;
  private readonly kinds: QaBugKindService;

  constructor(
    @Inject(QaBugService) bugs: QaBugService,
    @Inject(QaBugDetailService) detail: QaBugDetailService,
    @Inject(QaBugKindService) kinds: QaBugKindService,
  ) {
    this.bugs = bugs;
    this.detail = detail;
    this.kinds = kinds;
  }

  @Get()
  async list(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugProjectParamDto,
    @Query() query: QaBugListQueryDto,
  ): Promise<QaBugList> {
    return {
      items: await this.bugs.list(
        session.userId,
        params.ws,
        params.projectKey,
        query,
      ),
    };
  }

  @Post()
  create(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugProjectParamDto,
    @Body() body: CreateQaBugDto,
  ): Promise<QaBugReport> {
    return this.bugs.create(
      session.userId,
      params.ws,
      params.projectKey,
      body as CreateQaBugInput,
    );
  }

  @Get('assignee-options')
  async assigneeOptions(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugProjectParamDto,
  ): Promise<QaBugAssigneeOptions> {
    return {
      items: await this.detail.assigneeOptions(
        session.userId,
        params.ws,
        params.projectKey,
      ),
    };
  }

  @Get('by-seq/:seq')
  getBySeq(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugSeqParamDto,
  ): Promise<QaBugDetail> {
    return this.detail.getBySeq(
      session.userId,
      params.ws,
      params.projectKey,
      params.seq,
    );
  }

  @Get(':bugId')
  get(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
  ): Promise<QaBugDetail> {
    return this.detail.get(
      session.userId,
      params.ws,
      params.projectKey,
      params.bugId,
    );
  }

  @Patch(':bugId')
  update(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: UpdateQaBugDto,
  ): Promise<QaBugReport> {
    return this.bugs.update(session.userId, params, body as UpdateQaBugInput);
  }

  @Post(':bugId/assign')
  assign(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: AssignQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.assign(session.userId, params, body);
  }

  @Post(':bugId/reassign')
  reassign(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: ReassignQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.reassign(session.userId, params, body);
  }

  @Post(':bugId/needs-repro')
  needsRepro(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: NeedsReproQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.needsRepro(session.userId, params, body);
  }

  @Post(':bugId/supplement')
  supplement(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: SupplementQaBugDto,
  ): Promise<QaBugDetail> {
    return this.kinds.supplement(
      session.userId,
      params,
      body as SupplementQaBugInput,
    );
  }

  @Post(':bugId/resubmit')
  resubmit(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
  ): Promise<QaBugDetail> {
    return this.kinds.resubmit(session.userId, params);
  }

  @Post(':bugId/urgent-action')
  urgentAction(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: UrgentActionQaBugDto,
  ): Promise<QaBugDetail> {
    return this.kinds.urgentAction(session.userId, params, body);
  }

  @Post(':bugId/follow-up-docs')
  followUpDocs(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: FollowUpDocsQaBugDto,
  ): Promise<QaBugDetail> {
    return this.kinds.followUpDocs(session.userId, params, body);
  }

  @Post(':bugId/start-fix')
  startFix(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: StartFixQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.startFix(session.userId, params, body);
  }

  @Post(':bugId/fix')
  fix(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: FixQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.fix(session.userId, params, body);
  }

  @Post(':bugId/reverify')
  reverify(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: ReverifyQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.reverify(
      session.userId,
      params,
      body as ReverifyQaBugInput,
    );
  }

  @Post(':bugId/hold')
  hold(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: HoldQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.hold(session.userId, params, body);
  }

  @Post(':bugId/reopen')
  reopen(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
  ): Promise<QaBugDetail> {
    return this.detail.reopen(session.userId, params);
  }

  @Post(':bugId/comments')
  comment(
    @CurrentSession() session: ActiveSession,
    @Param() params: QaBugParamDto,
    @Body() body: CommentQaBugDto,
  ): Promise<QaBugDetail> {
    return this.detail.comment(session.userId, params, body);
  }
}
