import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  CommentBody,
  CommentTarget,
  CommentTargetLabel,
  IssueNumber,
  IssueTimelineEntryType,
  ProjectKey,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { threadFor } from '@/mcp/core/write-receipt.ts';
import { CommentService } from '@/modules/comment/comment.service.ts';
import { IssueCommentService } from '@/modules/comment/issue-comment.service.ts';
import { IssueTimelineService } from '@/modules/issue/issue-timeline.ts';

const CommentTargetKind = z.enum(['document', 'issue']);

const ListCommentsInput = z.object({
  projectKey: ProjectKey,
  targetType: CommentTargetKind,
  documentId: z.uuid().optional(),
  issueNumber: IssueNumber.optional(),
});

const CreateCommentInput = z.object({
  projectKey: ProjectKey,
  targetType: CommentTargetKind,
  body: CommentBody,
  documentId: z.uuid().optional(),
  issueNumber: IssueNumber.optional(),
  threadId: z.uuid().optional(),
  target: CommentTarget.optional(),
  targetLabel: CommentTargetLabel.optional(),
});

function invalidInput(message: string): McpToolResult<never> {
  return { ok: false, code: 'agent.invalid_input', message };
}

/** 문서 · 이슈 댓글 조회 및 작성 MCP 도구 묶음 */
@Injectable()
export class CommentTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly docComments: CommentService;
  private readonly issueComments: IssueCommentService;
  private readonly timeline: IssueTimelineService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(CommentService) docComments: CommentService,
    @Inject(IssueCommentService) issueComments: IssueCommentService,
    @Inject(IssueTimelineService) timeline: IssueTimelineService,
  ) {
    this.guard = guard;
    this.docComments = docComments;
    this.issueComments = issueComments;
    this.timeline = timeline;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_comments',
        title: '댓글 목록 조회',
        description:
          '대상 문서(documentId) 또는 이슈(issueNumber)의 댓글 목록을 반환합니다 (read 스코프 필요).',
        inputSchema: ListCommentsInput,
        readOnly: true,
        execute: (principal, args) => this.runListComments(principal, args),
      },
      {
        name: 'create_comment',
        title: '댓글 작성',
        description:
          '이슈 또는 문서에 댓글(또는 기존 문서 대화 답글)을 작성합니다 (comment 스코프 필요).',
        inputSchema: CreateCommentInput,
        readOnly: false,
        execute: (principal, args) => this.runCreateComment(principal, args),
      },
    ];
  }

  async runListComments(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run<unknown>(async () => {
      const input = ListCommentsInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      if (input.targetType === CommentTargetKind.enum.document) {
        if (!input.documentId) {
          return invalidInput('문서 댓글 조회에는 documentId가 필요합니다.');
        }
        const data = await this.docComments.list(principal.actor.userId, {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          documentId: input.documentId,
        });
        return { ok: true, data };
      }
      if (input.issueNumber === undefined) {
        return invalidInput('이슈 댓글 조회에는 issueNumber가 필요합니다.');
      }
      const { items } = await this.timeline.list(principal.actor.userId, {
        ws: principal.actor.slug,
        projectKey: resolved.project.key,
        number: input.issueNumber,
      });
      return {
        ok: true,
        data: {
          items: items.filter(
            (entry) => entry.type === IssueTimelineEntryType.Comment,
          ),
        },
      };
    });
  }

  async runCreateComment(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum.comment,
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = CreateCommentInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      if (input.targetType === CommentTargetKind.enum.issue) {
        return this.createIssueComment(principal, resolved.project.key, input);
      }
      return this.createDocumentComment(principal, resolved.project.key, input);
    });
  }

  private async createIssueComment(
    principal: McpPrincipal,
    projectKey: string,
    input: z.infer<typeof CreateCommentInput>,
  ): Promise<McpToolResult<unknown>> {
    if (input.issueNumber === undefined) {
      return invalidInput('이슈 댓글 작성에는 issueNumber가 필요합니다.');
    }
    const data = await this.issueComments.create(
      principal.actor.userId,
      { ws: principal.actor.slug, projectKey, number: input.issueNumber },
      { body: input.body },
    );
    return { ok: true, data };
  }

  private async createDocumentComment(
    principal: McpPrincipal,
    projectKey: string,
    input: z.infer<typeof CreateCommentInput>,
  ): Promise<McpToolResult<unknown>> {
    if (!input.documentId) {
      return invalidInput('문서 댓글 작성에는 documentId가 필요합니다.');
    }
    const docParams = {
      ws: principal.actor.slug,
      projectKey,
      documentId: input.documentId,
    };
    if (input.threadId) {
      const data = await this.docComments.reply(
        principal.actor.userId,
        { ...docParams, threadId: input.threadId },
        { body: input.body },
      );
      return { ok: true, data: threadFor(principal, data) };
    }
    if (!input.target) {
      return invalidInput(
        '새 문서 대화 작성에는 target(row/block/pin/text)이 필요합니다.',
      );
    }
    const data = await this.docComments.create(
      principal.actor.userId,
      docParams,
      {
        target: input.target,
        targetLabel: input.targetLabel,
        body: input.body,
      },
    );
    return { ok: true, data: threadFor(principal, data) };
  }
}
