import { AgentScope } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import {
  STUB_PROJECT,
  STUB_USER_ID,
  stubGuard,
  stubPrincipal,
} from '@/mcp/testing/mcp-tool-stubs.ts';
import { QaTaskTools } from '@/mcp/tools/qa-task.tools.ts';
import type { QaTaskService } from '@/modules/qa-case/qa-task.service.ts';

const TASKS = [
  { kind: 'fix', key: 'BUG-1' },
  { kind: 'fix', key: 'BUG-2' },
  { kind: 'case', key: 'QA-1' },
];

describe('QaTaskTools', () => {
  it('list_my_qa_tasks는 토큰 주인의 할 일을 종류로 거르고 나눠 준다', async () => {
    const listMine = vi.fn().mockResolvedValue(TASKS);
    const tools = new QaTaskTools(stubGuard(), {
      listMine,
    } as unknown as QaTaskService);
    expect(
      tools.definitions().map(({ name, readOnly }) => [name, readOnly]),
    ).toEqual([['list_my_qa_tasks', true]]);

    const res = await tools.runList(stubPrincipal(AgentScope.enum.read), {
      projectKey: STUB_PROJECT.projectKey,
      kind: 'fix',
      limit: 1,
    });
    expect(listMine).toHaveBeenCalledWith(STUB_USER_ID, STUB_PROJECT);
    expect(res).toMatchObject({
      ok: true,
      data: { total: 2, items: [TASKS[0]], hasMore: true, nextOffset: 1 },
    });
  });
});
