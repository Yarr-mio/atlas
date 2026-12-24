import { Inject, Injectable } from '@nestjs/common';
import { ProjectKey, SEARCH_QUERY_MAX, type SearchHit } from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { IssueWorkContextService } from '@/modules/issue/issue-work-context.service.ts';
import { LinkQueryService } from '@/modules/link-target/link-query.service.ts';
import { SearchService } from '@/modules/search/search.service.ts';

const WorkContextInput = z.object({
  branch: z.string().trim().min(1).optional(),
  issueKey: z.string().trim().min(1).optional(),
  projectKey: ProjectKey.optional(),
});

const SearchInput = z.object({
  q: z.string().trim().min(1).max(SEARCH_QUERY_MAX),
  projectKey: ProjectKey.optional(),
});

const GetLinksInput = z.object({
  projectKey: ProjectKey,
  anchorId: z.uuid().optional(),
  documentId: z.uuid().optional(),
  itemKey: z.uuid().optional(),
});

function filterHits(
  hits: readonly SearchHit[],
  allowedKeys: ReadonlySet<string>,
): SearchHit[] {
  return hits.filter((hit) => allowedKeys.has(hit.project.key));
}

/** 공통 맥락 · 검색 · 양방향 링크 조회 MCP 도구 묶음 */
@Injectable()
export class ContextSearchLinkTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly searchService: SearchService;
  private readonly linkQuery: LinkQueryService;
  private readonly workContext: IssueWorkContextService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(SearchService) searchService: SearchService,
    @Inject(LinkQueryService) linkQuery: LinkQueryService,
    @Inject(IssueWorkContextService) workContext: IssueWorkContextService,
  ) {
    this.guard = guard;
    this.searchService = searchService;
    this.linkQuery = linkQuery;
    this.workContext = workContext;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'get_work_context',
        title: '작업 맥락 통합 조회',
        description:
          'branch 또는 issueKey를 기준으로 관련 이슈·마지막 인계·최근 진행 기록·브랜치 개발 문서·연결된 기획 항목을 한 번에 반환합니다.',
        inputSchema: WorkContextInput,
        readOnly: true,
        execute: (principal, args) => this.runWorkContext(principal, args),
      },
      {
        name: 'search',
        title: '통합 키워드 검색',
        description:
          '키워드로 허용된 프로젝트 내 기획 문서·기획 항목·개발 문서를 검색합니다.',
        inputSchema: SearchInput,
        readOnly: true,
        execute: (principal, args) => this.runSearch(principal, args),
      },
      {
        name: 'get_links',
        title: '양방향 링크 및 재검토 상태 조회',
        description:
          'anchorId(또는 documentId + itemKey)를 기준으로 나가는/들어오는 링크, 재검토 배지 상태, TC 행 역참조를 반환합니다.',
        inputSchema: GetLinksInput,
        readOnly: true,
        execute: (principal, args) => this.runGetLinks(principal, args),
      },
    ];
  }

  async runWorkContext(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = WorkContextInput.parse(rawArgs);
      if (!input.branch && !input.issueKey) {
        return {
          ok: false,
          code: 'agent.invalid_input',
          message: 'branch 또는 issueKey 중 하나는 필요합니다.',
        };
      }
      const data = await this.workContext.getWorkContext(
        principal.actor.userId,
        principal.actor.slug,
        {
          branch: input.branch,
          issueKey: input.issueKey,
          projectKey: input.projectKey,
          allowedProjectIds: principal.projectIds,
        },
      );
      return { ok: true, data };
    });
  }

  async runSearch(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = SearchInput.parse(rawArgs);
      if (input.projectKey) {
        const resolved = await this.guard.resolveProject(
          principal,
          input.projectKey,
        );
        if (!resolved.ok) {
          return resolved;
        }
      }
      const allowedProjectIds =
        principal.projectIds.size > 0 ? [...principal.projectIds] : undefined;
      const [result, allowedKeys] = await Promise.all([
        this.searchService.search(
          principal.actor.userId,
          principal.actor.slug,
          { q: input.q, project: input.projectKey },
          { allowedProjectIds },
        ),
        this.guard.allowedProjectKeys(principal),
      ]);
      return {
        ok: true,
        data: {
          current: filterHits(result.current, allowedKeys),
          others: filterHits(result.others, allowedKeys),
        },
      };
    });
  }

  async runGetLinks(
    principal: McpPrincipal,
    rawArgs: unknown,
  ): Promise<McpToolResult<unknown>> {
    const denied = await this.guard.checkRead(principal);
    if (denied) {
      return denied;
    }
    return this.guard.run(async () => {
      const input = GetLinksInput.parse(rawArgs);
      if (!input.anchorId && !(input.documentId && input.itemKey)) {
        return {
          ok: false,
          code: 'agent.invalid_input',
          message: 'anchorId 또는 documentId와 itemKey가 필요합니다.',
        };
      }
      const resolved = await this.guard.resolveProject(
        principal,
        input.projectKey,
      );
      if (!resolved.ok) {
        return resolved;
      }
      const data = await this.linkQuery.getLinks(
        principal.actor.userId,
        { ws: principal.actor.slug, projectKey: resolved.project.key },
        {
          anchorId: input.anchorId,
          documentId: input.documentId,
          itemKey: input.itemKey,
        },
      );
      return { ok: true, data };
    });
  }
}
