import { describe, expect, it } from 'vitest';
import type { McpToolGroup } from '@/mcp/core/mcp-tool.ts';
import type { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { MCP_WRITE_TEXT_MAX } from '@/mcp/core/write-limits.ts';
import { ApiSpecWriteTools } from '@/mcp/tools/api-spec-write.tools.ts';
import { DevDocWriteTools } from '@/mcp/tools/dev-doc-write.tools.ts';
import { FixedDocWriteTools } from '@/mcp/tools/fixed-doc-write.tools.ts';
import { PlanningWriteTools } from '@/mcp/tools/planning-write.tools.ts';

const NO_GUARD = {} as McpToolGuard;
const NONE = {} as never;
const GROUPS: readonly McpToolGroup[] = [
  new DevDocWriteTools(NO_GUARD, NONE, NONE, NONE),
  new PlanningWriteTools(NO_GUARD, NONE),
  new ApiSpecWriteTools(NO_GUARD, NONE, NONE),
  new FixedDocWriteTools(NO_GUARD, NONE),
];

const UUID = '00000000-0000-4000-8000-000000000010';
const project = { projectKey: 'ATLAS' };

function accepts(name: string, args: Record<string, unknown>): boolean {
  const tool = GROUPS.flatMap((group) => group.definitions()).find(
    (definition) => definition.name === name,
  );
  return tool!.inputSchema!.safeParse({ ...project, ...args }).success;
}

/** 글 하나로 상한을 넘기는 입력과, 여러 칸에 나눠 담아 합쳐서 넘기는 입력 */
type LimitCase = [string, (text: string) => Record<string, unknown>];
const CASES: LimitCase[] = [
  ['create_dev_doc', (markdown) => ({ title: '문서', common: true, markdown })],
  [
    'edit_dev_doc',
    (content) => ({
      devDocId: UUID,
      op: 'append_section',
      sectionTitle: '절',
      content,
    }),
  ],
  [
    'edit_dev_doc',
    (sectionTitle) => ({
      devDocId: UUID,
      op: 'append_section',
      sectionTitle,
      content: '본문',
    }),
  ],
  [
    'edit_prd',
    (text) => ({
      intent: '추가',
      ops: ['a', 'b'].map((title) => ({
        op: 'add_row',
        table: 'functional',
        cells: { title, detail: text.slice(0, text.length / 2) },
      })),
    }),
  ],
  [
    'upsert_endpoint',
    (text) => ({
      method: 'get',
      path: '/api/large',
      description: text.slice(0, text.length / 2),
      requestExample: text.slice(0, text.length / 2),
    }),
  ],
  ['upsert_schema', (description) => ({ name: 'Large', description })],
  ...['edit_architecture', 'edit_environment'].map((name): LimitCase => [
    name,
    (text) => ({
      ops: ['a', 'b'].map((sectionTitle) => ({
        op: 'append_section',
        sectionTitle,
        content: text.slice(0, text.length / 2),
      })),
    }),
  ]),
];

describe('문서 쓰기 도구의 호출당 글자 수 상한', () => {
  it.each(CASES)('%s: 상한을 넘으면 받지 않는다', (name, argsOf) => {
    expect(accepts(name, argsOf('짧은 글'))).toBe(true);
    expect(accepts(name, argsOf('가'.repeat(MCP_WRITE_TEXT_MAX + 2)))).toBe(
      false,
    );
  });
});
