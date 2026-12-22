import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type CommentBodyInput,
  ErrorCode,
  InboxKind,
  type IssueCommentEntry,
  type IssueEntryParam,
  type IssueParam,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { lockCommentThread } from '@/infra/prisma/index.ts';
import {
  inboxItemChanged,
  issueChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import {
  resolveMentions,
  syncMentions,
  writeCommentMessage,
} from '@/modules/comment/comment-mentions.ts';
import type { InboxChanges } from '@/modules/comment/comment-events.ts';
import { LIVE_THREAD, MESSAGE_ORDER } from '@/modules/comment/comment-view.ts';
import {
  ISSUE_COMMENT_SELECT,
  toIssueCommentEntry,
} from '@/modules/comment/issue-comment-timeline.ts';
import { withdrawInbox } from '@/modules/inbox/inbox-delivery.ts';
import { findIssueRow } from '@/modules/issue/issue-read.ts';
import { type IssueContext, IssueScope } from '@/modules/issue/issue-scope.ts';

const COMMENT_NOT_FOUND = '댓글을 찾을 수 없습니다.';
const NOT_AUTHOR = '내 댓글만 고치거나 지울 수 있습니다.';

interface IssueCommentContext extends IssueContext {
  issueId: string;
}

interface OwnComment {
  context: IssueCommentContext;
  threadId: string;
  messageId: string;
}

/**
 * 이슈 댓글(W13-02): 쓰기 · 고치기 · 지우기 · 멘션. 저장은 comment_thread.issue_id, 대화 하나에 댓글 하나다
 * (답글 · 해결 없음). 팀원이면 쓰고, 고치기 · 지우기는 쓴 사람만. 멘션은 문서 댓글과 같은 받은함 행(mention)
 */
@Injectable()
export class IssueCommentService {
  private readonly scope: IssueScope;
  private readonly bus: RealtimeBus;

  constructor(
    @Inject(IssueScope) scope: IssueScope,
    @Inject(RealtimeBus) bus: RealtimeBus,
  ) {
    this.scope = scope;
    this.bus = bus;
  }

  async create(
    userId: string,
    params: IssueParam,
    { body }: CommentBodyInput,
  ): Promise<IssueCommentEntry> {
    const context = await this.resolve(userId, params);
    const { actor, tenant, issueId } = context;
    const { threadId, created } = await tenant.$transaction(async (tx) => {
      const thread = await tx.commentThread.create({
        data: { workspaceId: actor.workspaceId, issueId, createdBy: userId },
        select: { id: true },
      });
      const recipients = await writeCommentMessage(tx, {
        workspaceId: actor.workspaceId,
        threadId: thread.id,
        authorId: userId,
        body,
      });
      return { threadId: thread.id, created: recipients };
    });
    this.publish(context, { created });
    return this.find(context, threadId);
  }

  async edit(
    userId: string,
    params: IssueEntryParam,
    { body }: CommentBodyInput,
  ): Promise<IssueCommentEntry> {
    const { context, threadId, messageId } = await this.own(userId, params);
    const created = await context.tenant.$transaction(async (tx) => {
      await lockCommentThread(tx, context.actor.workspaceId, threadId);
      const mentions = await resolveMentions(tx, body);
      const { count } = await tx.commentMessage.updateMany({
        where: { id: messageId, deletedAt: null },
        data: { bodyMd: mentions.body, editedAt: new Date() },
      });
      if (count === 0) {
        throw notFoundError(COMMENT_NOT_FOUND);
      }
      return syncMentions(tx, {
        workspaceId: context.actor.workspaceId,
        messageId,
        authorId: userId,
        userIds: mentions.userIds,
      });
    });
    this.publish(context, { created });
    return this.find(context, threadId);
  }

  /** 대화의 댓글을 모두 지우고 그 멘션 받은함 행도 지운다(원천이 사라지면 항목도 지운다, 알림 노트) */
  async remove(userId: string, params: IssueEntryParam): Promise<void> {
    const { context, threadId } = await this.own(userId, params);
    const deleted = await context.tenant.$transaction(async (tx) => {
      await lockCommentThread(tx, context.actor.workspaceId, threadId);
      const messages = await tx.commentMessage.updateManyAndReturn({
        where: { threadId, deletedAt: null },
        data: { deletedAt: new Date() },
        select: { id: true },
      });
      return withdrawInbox(
        tx,
        InboxKind.enum.mention,
        messages.map(({ id }) => id),
      );
    });
    this.publish(context, { deleted });
  }

  private async resolve(
    userId: string,
    params: IssueParam,
  ): Promise<IssueCommentContext> {
    const context = await this.scope.resolve(userId, params);
    const issue = await findIssueRow(
      context.tenant,
      context.project.id,
      params.number,
    );
    return { ...context, issueId: issue.id };
  }

  /** 그 이슈의 살아 있는 댓글이고 내가 쓴 것. 없으면 404, 남의 댓글이면 403 */
  private async own(
    userId: string,
    { entryId, ...params }: IssueEntryParam,
  ): Promise<OwnComment> {
    const context = await this.resolve(userId, params);
    const message = await context.tenant.commentMessage.findFirst({
      where: {
        threadId: entryId,
        deletedAt: null,
        thread: { issueId: context.issueId },
      },
      orderBy: MESSAGE_ORDER,
      select: { id: true, authorId: true },
    });
    if (!message) {
      throw notFoundError(COMMENT_NOT_FOUND);
    }
    if (message.authorId !== userId) {
      throw new AppError(
        ErrorCode.AuthForbidden,
        HttpStatus.FORBIDDEN,
        NOT_AUTHOR,
      );
    }
    return { context, threadId: entryId, messageId: message.id };
  }

  private async find(
    { tenant, issueId }: IssueCommentContext,
    threadId: string,
  ): Promise<IssueCommentEntry> {
    const row = await tenant.commentThread.findFirst({
      where: { id: threadId, issueId, ...LIVE_THREAD },
      select: ISSUE_COMMENT_SELECT,
    });
    const entry = row && toIssueCommentEntry(row);
    if (!entry) {
      throw notFoundError(COMMENT_NOT_FOUND);
    }
    return entry;
  }

  /** 커밋 뒤 SSE: 이슈(팀 전체, 타임라인 무효화) + 멘션 받은함(받는 사람 본인) */
  private publish(
    { actor, project, issueId }: IssueCommentContext,
    inbox: InboxChanges,
  ): void {
    this.bus.publish(
      actor.workspaceId,
      issueChanged(project.id, issueId, SseOp.enum.updated),
      ...(inbox.created ?? []).map((id) =>
        inboxItemChanged(id, SseOp.enum.created),
      ),
      ...(inbox.deleted ?? []).map((id) =>
        inboxItemChanged(id, SseOp.enum.deleted),
      ),
    );
  }
}
