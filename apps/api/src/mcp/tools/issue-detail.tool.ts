import { Inject, Injectable } from '@nestjs/common';
import { IssueNumber, parseIssueKey, ProjectKey } from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { IssueLinkService } from '@/modules/issue/issue-link.service.ts';
import { IssueTimelineService } from '@/modules/issue/issue-timeline.ts';
import { IssueService } from '@/modules/issue/issue.service.ts';

const GetIssueInput = z.object({
  issueKey: z.string().trim().min(1).optional(),
  projectKey: ProjectKey.optional(),
  number: IssueNumber.optional(),
});

function resolveIssueRef(input: z.infer<typeof GetIssueInput>): {
  projectKey: string;
  number: number;
} | null {
  if (input.issueKey) {
    return parseIssueKey(input.issueKey);
  }
  if (input.projectKey && input.number !== undefined) {
    return { projectKey: input.projectKey, number: input.number };
  }
  return null;
}

/** 이슈 상세 · 연결 문서 · 타임라인 조회 MCP 도구 */
@Injectable()
export class IssueDetailTool implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly issues: IssueService;
  private readonly links: IssueLinkService;
  private readonly timeline: IssueTimelineService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(IssueService) issues: IssueService,
    @Inject(IssueLinkService) links: IssueLinkService,
    @Inject(IssueTimelineService) timeline: IssueTimelineService,
  ) {
    this.guard = guard;
    this.issues = issues;
    this.links = links;
    this.timeline = timeline;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'get_issue',
        title: '이슈 상세 조회',
        description:
          'issueKey(예: ATLAS-21) 또는 projectKey + number로 이슈 상세, 연결된 문서/브랜치/PR, 타임라인(댓글·진행 기록)을 반환합니다.',
        inputSchema: GetIssueInput,
        readOnly: true,
        execute: (principal, args) => this.run(principal, args),
      },
    ];
  }

  async run(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = GetIssueInput.parse(rawArgs);
      const ref = resolveIssueRef(input);
      if (!ref) {
        return {
          ok: false,
          code: 'agent.invalid_input',
          message: '유효한 issueKey 또는 projectKey와 number가 필요합니다.',
        };
      }
      const resolved = await this.guard.resolveProject(
        principal,
        ref.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const params = {
        ws: principal.actor.slug,
        projectKey: resolved.project.key,
        number: ref.number,
      };
      const [issue, links, timeline] = await Promise.all([
        this.issues.get(principal.actor.userId, params),
        this.links.list(principal.actor.userId, params),
        this.timeline.list(principal.actor.userId, params),
      ]);
      return {
        ok: true,
        data: { issue, links: links.items, timeline: timeline.items },
      };
    });
  }
}
