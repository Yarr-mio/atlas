import { AgentScope } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import {
  STUB_PROJECT,
  STUB_USER_ID,
  stubGuard,
  stubPrincipal,
} from '@/mcp/testing/mcp-tool-stubs.ts';
import { QaIncidentTools } from '@/mcp/tools/qa-incident.tools.ts';
import type { QaIncidentService } from '@/modules/qa-case/qa-incident.service.ts';

const { projectKey } = STUB_PROJECT;
const ITEMS = [
  { key: 'INC-2', type: 'retrospective' },
  { key: 'INC-1', type: 'report' },
];
const DETAIL = {
  key: 'INC-1',
  type: 'report',
  content: {
    info: { system: '가'.repeat(400) },
    links: [],
    bugs: [],
    sections: [],
  },
};
const reader = stubPrincipal(AgentScope.enum.read);

function setup() {
  const service = {
    list: vi.fn().mockResolvedValue(ITEMS),
    getBySeq: vi.fn().mockResolvedValue(DETAIL),
  };
  const tools = new QaIncidentTools(
    stubGuard(),
    service as unknown as QaIncidentService,
  );
  return { service, tools };
}

describe('QaIncidentTools', () => {
  it('목록을 종류로 거른다', async () => {
    const { tools } = setup();
    expect(tools.definitions().map(({ name }) => name)).toEqual([
      'list_qa_incident_reports',
      'get_qa_incident_report',
    ]);
    const res = await tools.runList(reader, { projectKey, type: 'report' });
    expect(res).toMatchObject({
      ok: true,
      data: { total: 1, items: [ITEMS[1]], hasMore: false },
    });
  });

  it('번호나 키로 열고 본문은 글로 준다', async () => {
    const { service, tools } = setup();
    for (const target of [{ seq: 1 }, { incidentKey: 'inc-1' }]) {
      const res = await tools.runGet(reader, { projectKey, ...target });
      expect(service.getBySeq).toHaveBeenLastCalledWith(STUB_USER_ID, {
        ...STUB_PROJECT,
        seq: 1,
      });
      expect(res).toMatchObject({
        ok: true,
        data: { incident: { key: 'INC-1' }, body: { truncated: false } },
      });
      expect(res.ok && res.data).not.toHaveProperty('incident.content');
    }
  });

  it('대상이 없거나 키 모양이 다르면 거절한다', async () => {
    const { service, tools } = setup();
    for (const target of [{}, { incidentKey: 'BUG-1' }]) {
      const res = await tools.runGet(reader, { projectKey, ...target });
      expect(res).toMatchObject({ ok: false, code: 'agent.invalid_input' });
    }
    expect(service.getBySeq).not.toHaveBeenCalled();
  });
});
