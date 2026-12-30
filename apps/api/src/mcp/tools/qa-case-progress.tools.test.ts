import { randomUUID } from 'node:crypto';
import { AgentScope } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import {
  STUB_PROJECT,
  STUB_USER_ID,
  stubGuard,
  stubPrincipal,
} from '@/mcp/testing/mcp-tool-stubs.ts';
import { QaCaseProgressTools } from '@/mcp/tools/qa-case-progress.tools.ts';
import type { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import type { QaCompletionService } from '@/modules/qa-case/qa-completion.service.ts';
import type { QaTcHistoryService } from '@/modules/qa-case/qa-tc-history.service.ts';

const { projectKey } = STUB_PROJECT;
const CASE_ID = randomUUID();
const COMPLETION = {
  blockers: { met: true, passed: 1, total: 1, remaining: [] },
  bugs: { met: false, open: [{ key: 'BUG-1', severity: 'critical' }] },
  rounds: [],
  activities: [],
};
const reader = stubPrincipal(AgentScope.enum.read);

function setup() {
  const getBySeq = vi.fn().mockResolvedValue({ id: CASE_ID });
  const get = vi.fn().mockResolvedValue(COMPLETION);
  const list = vi.fn().mockResolvedValue({ items: [], nextCursor: 'next' });
  const tools = new QaCaseProgressTools(
    stubGuard(),
    { getBySeq } as unknown as QaCaseService,
    { get } as unknown as QaCompletionService,
    { list } as unknown as QaTcHistoryService,
  );
  return { get, list, tools };
}

describe('QaCaseProgressTools', () => {
  it('get_qa_completion은 QA 번호로 찾고 충족 여부를 함께 준다', async () => {
    const { get, tools } = setup();
    expect(tools.definitions().map(({ name }) => name)).toEqual([
      'get_qa_completion',
      'list_qa_tc_changes',
    ]);
    const res = await tools.runCompletion(reader, {
      projectKey,
      qaKey: 'QA-1',
    });
    expect(get).toHaveBeenCalledWith(STUB_USER_ID, {
      ...STUB_PROJECT,
      qaCaseId: CASE_ID,
    });
    expect(res).toMatchObject({
      ok: true,
      data: { qaCaseId: CASE_ID, met: false, bugs: { openTotal: 1 } },
    });

    const invalid = await tools.runCompletion(reader, { projectKey });
    expect(invalid).toMatchObject({ ok: false, code: 'agent.invalid_input' });
  });

  it('list_qa_tc_changes는 필터와 커서를 그대로 넘긴다', async () => {
    const { list, tools } = setup();
    const query = { actorKind: 'agent', cursor: 'before', limit: 5 };
    const res = await tools.runChanges(reader, {
      projectKey,
      qaCaseId: CASE_ID,
      ...query,
    });
    expect(list).toHaveBeenCalledWith(
      STUB_USER_ID,
      { ...STUB_PROJECT, qaCaseId: CASE_ID },
      query,
    );
    expect(res).toMatchObject({ ok: true, data: { nextCursor: 'next' } });
  });
});
