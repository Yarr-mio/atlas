import { Inject, Injectable } from '@nestjs/common';
import {
  AgentScope,
  COMMIT_SHA_MAX,
  CreateIssueInput,
  ISSUE_BLOCKED_REASON_MAX,
  ISSUE_BODY_MAX,
  IssueNumber,
  IssuePriority,
  IssueStatus,
  IssueTitle,
  PostableStatusKind,
  PostStatusUpdateInput,
  ProjectKey,
  STATUS_UPDATE_REF_MAX,
  STATUS_UPDATE_TEXT_MAX,
  StatusUpdateLinksInput,
  UpdateIssueInput,
} from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import {
  issueConflictFor,
  issueFor,
  statusUpdateFor,
} from '@/mcp/core/write-receipt.ts';
import { IssueProgressService } from '@/modules/issue/issue-progress.service.ts';
import { IssueService } from '@/modules/issue/issue.service.ts';

const CreateIssueToolInput = z.object({
  projectKey: ProjectKey,
  title: IssueTitle,
  bodyMd: z.string().max(ISSUE_BODY_MAX).optional(),
  status: IssueStatus.optional(),
  priority: IssuePriority.optional(),
  assigneeIds: z.array(z.uuid()).optional(),
  labelIds: z.array(z.uuid()).optional(),
  parentNumber: IssueNumber.nullable().optional(),
});

const UpdateIssueToolInput = z.object({
  projectKey: ProjectKey,
  number: IssueNumber,
  version: z.number().int().positive(),
  title: IssueTitle.optional(),
  bodyMd: z.string().max(ISSUE_BODY_MAX).optional(),
  status: IssueStatus.optional(),
  priority: IssuePriority.optional(),
  blocked: z.boolean().optional(),
  blockedReason: z
    .string()
    .trim()
    .max(ISSUE_BLOCKED_REASON_MAX)
    .nullable()
    .optional(),
  assigneeIds: z.array(z.uuid()).optional(),
  labelIds: z.array(z.uuid()).optional(),
  parentNumber: IssueNumber.nullable().optional(),
});

const PostStatusToolInput = z.object({
  projectKey: ProjectKey,
  number: IssueNumber,
  kind: PostableStatusKind,
  summary: z.string().trim().max(STATUS_UPDATE_TEXT_MAX).optional(),
  next: z.string().trim().max(STATUS_UPDATE_TEXT_MAX).nullable().optional(),
  blockers: z.string().trim().max(STATUS_UPDATE_TEXT_MAX).nullable().optional(),
  branch: z
    .string()
    .trim()
    .min(1)
    .max(STATUS_UPDATE_REF_MAX)
    .nullable()
    .optional(),
  commitSha: z.string().trim().min(1).max(COMMIT_SHA_MAX).nullable().optional(),
  links: StatusUpdateLinksInput.optional(),
  assigneeIds: z.array(z.uuid()).optional(),
});

/** 이슈 생성 · 수정 · 진행/인계 기록 MCP 도구 묶음 */
@Injectable()
export class IssueWriteTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly issues: IssueService;
  private readonly progress: IssueProgressService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(IssueService) issues: IssueService,
    @Inject(IssueProgressService) progress: IssueProgressService,
  ) {
    this.guard = guard;
    this.issues = issues;
    this.progress = progress;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'create_issue',
        title: '이슈 생성',
        description:
          '프로젝트에 새 이슈를 생성합니다 (issue:write 스코프 필요).',
        inputSchema: CreateIssueToolInput,
        readOnly: false,
        execute: (principal, args) => this.runCreateIssue(principal, args),
      },
      {
        name: 'update_issue',
        title: '이슈 수정',
        description:
          'version 낙관적 잠금으로 이슈 필드/상태를 수정합니다. 버전 불일치 시 issue.version_conflict와 현재 값(details.current)을 반환합니다. read 스코프가 없으면 이슈 내용 대신 번호 · 상태 · version만 반환합니다.',
        inputSchema: UpdateIssueToolInput,
        readOnly: false,
        execute: (principal, args) => this.runUpdateIssue(principal, args),
      },
      {
        name: 'post_status_update',
        title: '이슈 진행·인계 기록 작성',
        description:
          'start · progress · blocked · handoff · done 기록을 남기고 작업 점유(2시간)를 획득/연장/해제합니다. handoff는 next가 필수입니다.',
        inputSchema: PostStatusToolInput,
        readOnly: false,
        execute: (principal, args) => this.runPostStatus(principal, args),
      },
    ];
  }

  async runCreateIssue(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum['issue:write'],
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const { projectKey, ...fields } = CreateIssueToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const input = CreateIssueInput.parse(fields);
      const data = await this.issues.create(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        input,
      );
      return { ok: true, data: issueFor(principal, data) };
    });
  }

  async runUpdateIssue(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum['issue:write'],
    );
    if (denied) {
      return denied;
    }
    const result = await this.guard.run<unknown>(async () => {
      const { projectKey, number, ...fields } =
        UpdateIssueToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const input = UpdateIssueInput.parse(fields);
      const data = await this.issues.update(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          number,
        },
        input,
      );
      return { ok: true, data: issueFor(principal, data) };
    });
    return issueConflictFor(principal, result);
  }

  async runPostStatus(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkWrite(
      principal,
      AgentScope.enum['issue:write'],
    );
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const { projectKey, number, ...fields } =
        PostStatusToolInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(principal, projectKey);
      if (!resolved.ok) {
        return resolved;
      }
      const input = PostStatusUpdateInput.parse(fields);
      const result = await this.progress.post(
        principal.actor.userId,
        {
          ws: principal.actor.slug,
          projectKey: resolved.project.key,
          number,
        },
        input,
        { viaGrantId: principal.grantId },
      );
      const warnings = result.otherClaim
        ? [`현재 ${result.otherClaim.name}님이 이 이슈를 점유 중이었습니다.`]
        : [];
      return {
        ok: true,
        data: {
          update: statusUpdateFor(principal, result.update),
          issue: issueFor(principal, result.issue),
          otherClaim: result.otherClaim,
          warnings,
        },
      };
    });
  }
}
