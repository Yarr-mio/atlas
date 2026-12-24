import { Inject, Injectable } from '@nestjs/common';
import {
  ISSUE_ASSIGNEE_ME,
  ISSUE_ASSIGNEE_NONE,
  ISSUE_TITLE_MAX,
  IssueNumber,
  IssueSort,
  IssueStatus,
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
import { IssueQueryService } from '@/modules/issue/issue-query.service.ts';
import { IssueTeamService } from '@/modules/issue/issue-team.service.ts';

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

const ListIssuesInput = z.object({
  projectKey: ProjectKey,
  status: z.array(IssueStatus).min(1).optional(),
  assignee: z
    .array(
      z.union([z.enum([ISSUE_ASSIGNEE_ME, ISSUE_ASSIGNEE_NONE]), z.uuid()]),
    )
    .min(1)
    .optional(),
  label: z.array(z.uuid()).min(1).optional(),
  branch: z.array(z.uuid()).min(1).optional(),
  repo: z.array(z.uuid()).min(1).optional(),
  blocked: z.boolean().optional(),
  stale: z.boolean().optional(),
  parent: IssueNumber.optional(),
  topLevel: z.boolean().optional(),
  q: z.string().trim().min(1).max(ISSUE_TITLE_MAX).optional(),
  sort: IssueSort.default('updated'),
  limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  cursor: z.string().min(1).optional(),
});

const TeamStatusInput = z.object({
  projectKey: ProjectKey,
});

/** 이슈 목록 · 팀 현황 조회 MCP 도구 묶음 */
@Injectable()
export class IssueReadTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly queries: IssueQueryService;
  private readonly teamStatus: IssueTeamService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(IssueQueryService) queries: IssueQueryService,
    @Inject(IssueTeamService) teamStatus: IssueTeamService,
  ) {
    this.guard = guard;
    this.queries = queries;
    this.teamStatus = teamStatus;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_issues',
        title: '이슈 목록 조회',
        description:
          '상태·담당자·라벨·브랜치·검색어·멈춤(stale) 조건으로 프로젝트 이슈 목록을 커서 페이지네이션으로 조회합니다.',
        inputSchema: ListIssuesInput,
        readOnly: true,
        execute: (principal, args) => this.runListIssues(principal, args),
      },
      {
        name: 'get_team_status',
        title: '팀원별 진행 현황 조회',
        description:
          '팀원별 진행 중/리뷰 중 이슈, 마지막 진행 기록, 24시간 무응답(멈춤) 표시, 연결 PR 목록을 반환합니다.',
        inputSchema: TeamStatusInput,
        readOnly: true,
        execute: (principal, args) => this.runTeamStatus(principal, args),
      },
    ];
  }

  async runListIssues(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = ListIssuesInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.queries.list(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        {
          status: input.status,
          assignee: input.assignee,
          label: input.label,
          branch: input.branch,
          repo: input.repo,
          blocked: input.blocked,
          stale: input.stale,
          parent: input.parent,
          topLevel: input.topLevel,
          q: input.q,
          sort: input.sort,
          limit: input.limit,
          cursor: input.cursor,
        },
      );
      return { ok: true, data };
    });
  }

  async runTeamStatus(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = TeamStatusInput.parse(rawArgs);
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.teamStatus.status(principal.actor.userId, {
        ws: principal.actor.slug,
        projectKey: resolved.project.key,
      });
      return { ok: true, data };
    });
  }
}
