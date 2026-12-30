import { randomUUID } from 'node:crypto';
import { AgentScope } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { ASK_FIRST, QaBugStepRunner } from '@/mcp/core/qa-bug-step.ts';
import {
  STUB_PROJECT,
  STUB_USER_ID,
  stubGuard,
  stubPrincipal,
} from '@/mcp/testing/mcp-tool-stubs.ts';
import { QaBugWriteTools } from '@/mcp/tools/qa-bug-write.tools.ts';
import type { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import type { QaBugKindService } from '@/modules/qa-case/qa-bug-kind.service.ts';
import type { QaBugService } from '@/modules/qa-case/qa-bug.service.ts';
import type { AuditService } from '@/modules/workspace/audit.service.ts';

const { projectKey } = STUB_PROJECT;
const BUG_ID = randomUUID();
const AGENT = '노트북 에이전트';
const BUG = {
  id: BUG_ID,
  seq: 1,
  key: 'BUG-1',
  status: 'awaiting_fix',
  title: '남이 쓴 제목',
};
const writer = stubPrincipal(AgentScope.enum['qa:write']);
const target = { projectKey, bugId: BUG_ID };
const params = { ...STUB_PROJECT, bugId: BUG_ID };
const written = () => vi.fn().mockResolvedValue(BUG);

function setup() {
  const reports = { patchDraft: written(), submitDraft: written() };
  const kinds = { patch: written(), resubmit: written() };
  const checkWrite = vi.fn().mockResolvedValue(null);
  const audits = { agentName: vi.fn().mockResolvedValue(AGENT) };
  const tools = new QaBugWriteTools(
    reports as unknown as QaBugService,
    kinds as unknown as QaBugKindService,
    new QaBugStepRunner(
      stubGuard(checkWrite),
      {} as QaBugDetailService,
      audits as unknown as AuditService,
    ),
  );
  return { reports, kinds, checkWrite, tools };
}

describe('QaBugWriteTools', () => {
  it('쓰기 넷을 등록하고 올린 리포트를 바꾸는 도구만 확인을 안내한다', () => {
    const tools = setup().tools.definitions();
    expect(tools.every(({ readOnly }) => !readOnly)).toBe(true);
    expect(
      tools.map(({ name, description }) => [
        name,
        description.includes(ASK_FIRST),
      ]),
    ).toEqual([
      ['update_qa_bug_report_draft', false],
      ['submit_qa_bug_report', true],
      ['update_qa_bug_report', true],
      ['resubmit_qa_bug_report', true],
    ]);
  });

  it('보낸 칸과 에이전트 이름을 넘기고 제목 없이 답한다', async () => {
    const { reports, kinds, checkWrite, tools } = setup();
    const patch = { kind: 'bug', title: '새 제목' };
    const results = [
      await tools.runUpdateDraft(writer, { ...target, ...patch }),
      await tools.runSubmit(writer, target),
      await tools.runUpdateReport(writer, { ...target, ...patch }),
      await tools.runResubmit(writer, target),
    ];
    const scope = [STUB_USER_ID, params];
    expect(reports.patchDraft).toHaveBeenCalledWith(...scope, patch);
    expect(reports.submitDraft).toHaveBeenCalledWith(...scope, AGENT);
    expect(kinds.patch).toHaveBeenCalledWith(...scope, patch, AGENT);
    expect(kinds.resubmit).toHaveBeenCalledWith(...scope, AGENT);
    expect(checkWrite).toHaveBeenCalledTimes(results.length);
    for (const res of results) {
      expect(res).toMatchObject({ ok: true, data: { bugId: BUG_ID } });
      expect(JSON.stringify(res)).not.toContain(BUG.title);
    }
  });

  it('바꿀 값이 없으면 쓰지 않는다', async () => {
    const { kinds, tools } = setup();
    await expect(
      tools.runUpdateReport(writer, { ...target, kind: 'bug' }),
    ).rejects.toThrow();
    expect(kinds.patch).not.toHaveBeenCalled();
  });
});
