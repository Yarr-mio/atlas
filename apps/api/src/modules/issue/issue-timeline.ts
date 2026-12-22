import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type IssueParam,
  type IssueTimeline,
  type IssueTimelineEntry,
  type IssueTimelineEntryKind,
} from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { findIssueRow } from '@/modules/issue/issue-read.ts';
import { IssueScope } from '@/modules/issue/issue-scope.ts';

/**
 * 타임라인 항목 원천 하나(댓글 · 진행 기록). 원천 모듈이 onModuleInit에서 IssueTimelineSources에 등록한다.
 * 그 이슈의 살아 있는 항목을 모두 돌려준다(순서는 등록부가 맞춘다)
 */
export interface IssueTimelineSource {
  readonly kind: IssueTimelineEntryKind;
  list(tenant: TenantClient, issueId: string): Promise<IssueTimelineEntry[]>;
}

function byTime(a: IssueTimelineEntry, b: IssueTimelineEntry): number {
  return a.createdAt === b.createdAt
    ? a.id.localeCompare(b.id)
    : a.createdAt.localeCompare(b.createdAt);
}

/** 타임라인 원천 등록부. 모든 원천의 항목을 모아 오래된 것부터 늘어놓는다 */
@Injectable()
export class IssueTimelineSources {
  private readonly sources = new Map<
    IssueTimelineEntryKind,
    IssueTimelineSource
  >();

  register(source: IssueTimelineSource): void {
    if (this.sources.has(source.kind)) {
      throw new AppError(
        ErrorCode.ServerInternal,
        HttpStatus.INTERNAL_SERVER_ERROR,
        `타임라인 원천 '${source.kind}'가 이미 등록돼 있다.`,
      );
    }
    this.sources.set(source.kind, source);
  }

  async entries(
    tenant: TenantClient,
    issueId: string,
  ): Promise<IssueTimelineEntry[]> {
    const lists = await Promise.all(
      [...this.sources.values()].map((source) => source.list(tenant, issueId)),
    );
    return lists.flat().sort(byTime);
  }
}

/** 이슈 상세 타임라인(I-7): 팀원이면 읽는다. 휴지통 · 다른 팀 이슈는 404 */
@Injectable()
export class IssueTimelineService {
  private readonly scope: IssueScope;
  private readonly sources: IssueTimelineSources;

  constructor(
    @Inject(IssueScope) scope: IssueScope,
    @Inject(IssueTimelineSources) sources: IssueTimelineSources,
  ) {
    this.scope = scope;
    this.sources = sources;
  }

  async list(userId: string, params: IssueParam): Promise<IssueTimeline> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const issue = await findIssueRow(tenant, project.id, params.number);
    return { items: await this.sources.entries(tenant, issue.id) };
  }
}
