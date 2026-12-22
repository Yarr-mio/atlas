import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import {
  type IssueCommentEntry,
  IssueTimelineEntryType,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { LIVE_THREAD, MESSAGE_ORDER } from '@/modules/comment/comment-view.ts';
import {
  type IssueTimelineSource,
  IssueTimelineSources,
} from '@/modules/issue/issue-timeline.ts';

/** 이슈 댓글 대화가 읽는 칸: 첫(유일한) 댓글 */
export const ISSUE_COMMENT_SELECT = {
  id: true,
  createdAt: true,
  messages: {
    where: { deletedAt: null },
    orderBy: MESSAGE_ORDER,
    take: 1,
    select: {
      bodyMd: true,
      editedAt: true,
      author: { select: { id: true, name: true } },
    },
  },
} as const;

interface IssueCommentRow {
  id: string;
  createdAt: Date;
  messages: {
    bodyMd: string;
    editedAt: Date | null;
    author: { id: string; name: string };
  }[];
}

/** 대화 → 타임라인 항목. 댓글이 모두 지워진 대화는 null */
export function toIssueCommentEntry(
  row: IssueCommentRow,
): IssueCommentEntry | null {
  const [message] = row.messages;
  if (!message) {
    return null;
  }
  return {
    type: IssueTimelineEntryType.Comment,
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    author: { userId: message.author.id, name: message.author.name },
    body: message.bodyMd,
    editedAt: message.editedAt?.toISOString() ?? null,
  };
}

/** 타임라인의 댓글 원천(저장 comment_thread.issue_id) */
@Injectable()
export class IssueCommentTimeline implements IssueTimelineSource, OnModuleInit {
  readonly kind = IssueTimelineEntryType.Comment;
  private readonly sources: IssueTimelineSources;

  constructor(@Inject(IssueTimelineSources) sources: IssueTimelineSources) {
    this.sources = sources;
  }

  onModuleInit(): void {
    this.sources.register(this);
  }

  async list(
    tenant: TenantClient,
    issueId: string,
  ): Promise<IssueCommentEntry[]> {
    const rows = await tenant.commentThread.findMany({
      where: { issueId, ...LIVE_THREAD },
      select: ISSUE_COMMENT_SELECT,
    });
    return rows.flatMap((row) => toIssueCommentEntry(row) ?? []);
  }
}
