import { Inject, Injectable } from '@nestjs/common';
import { ProjectKey, QaTaskKind } from '@polaris/schema';
import { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { slicePage } from '@/mcp/core/qa-format.ts';
import { readQa } from '@/mcp/core/qa-tool-run.ts';
import { QaTaskService } from '@/modules/qa-case/qa-task.service.ts';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

const ListMyQaTasksInput = z.strictObject({
  projectKey: ProjectKey,
  kind: QaTaskKind.optional().describe(
    'fix 수정, reverify 재검증, assign 담당 지정 필요, case 담당 QA 건, test 남은 TC',
  ),
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
});

/** 내 QA 할 일 조회 MCP 도구 */
@Injectable()
export class QaTaskTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly tasks: QaTaskService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(QaTaskService) tasks: QaTaskService,
  ) {
    this.guard = guard;
    this.tasks = tasks;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_my_qa_tasks',
        title: '내 QA 할 일 조회',
        description:
          '토큰 주인에게 남은 QA 할 일(수정할 버그 · 재검증 · 담당 지정이 필요한 버그 · 담당 QA 건 · 남은 TC)을 조회합니다. 버그는 긴급한 것부터 나옵니다.',
        inputSchema: ListMyQaTasksInput,
        readOnly: true,
        execute: (principal, args) => this.runList(principal, args),
      },
    ];
  }

  runList(
    principal: McpPrincipal,
    args: unknown,
  ): Promise<McpToolResult<unknown>> {
    return readQa(this.guard, principal, {
      schema: ListMyQaTasksInput,
      args,
      run: async ({ kind, offset, limit }, params) => {
        const all = await this.tasks.listMine(principal.actor.userId, params);
        const page = slicePage(
          all.filter((task) => !kind || task.kind === kind),
          offset,
          limit,
        );
        const guidance = [
          ...(page.hasMore
            ? [`다음 할 일은 offset=${page.nextOffset}으로 다시 호출하세요.`]
            : []),
          '버그(BUG-)는 get_qa_bug_report, QA 건(QA-)은 get_qa_case, TC는 read_qa_tc로 자세히 조회하세요.',
        ];
        return {
          ok: true,
          data: { projectKey: params.projectKey, ...page, guidance },
        };
      },
    });
  }
}
