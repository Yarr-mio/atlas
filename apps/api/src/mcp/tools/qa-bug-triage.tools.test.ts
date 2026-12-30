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
import { QaBugTriageTools } from '@/mcp/tools/qa-bug-triage.tools.ts';
import type { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import type { QaBugKindService } from '@/modules/qa-case/qa-bug-kind.service.ts';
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
  const bugs = {
    assign: written(),
    reassign: written(),
    hold: written(),
    reopen: written(),
  };
  const kinds = { triage: written() };
  const detail = bugs as unknown as QaBugDetailService;
  const audits = { agentName: vi.fn().mockResolvedValue(AGENT) };
  const tools = new QaBugTriageTools(
    detail,
    kinds as unknown as QaBugKindService,
    new QaBugStepRunner(stubGuard(), detail, audits as unknown as AuditService),
  );
  return { bugs, kinds, tools };
}

describe('QaBugTriageTools', () => {
  it('쓰기 다섯을 등록하고 모두 사용자 확인을 안내한다', () => {
    const tools = setup().tools.definitions();
    expect(tools.map(({ name }) => name)).toEqual([
      'assign_qa_bug',
      'reassign_qa_bug',
      'triage_qa_bug',
      'hold_qa_bug',
      'reopen_qa_bug',
    ]);
    for (const { readOnly, description } of tools) {
      expect(readOnly).toBe(false);
      expect(description).toContain(ASK_FIRST);
    }
  });

  it('쓰기마다 에이전트 이름을 넘기고 제목 없이 답한다', async () => {
    const { bugs, kinds, tools } = setup();
    const assigneeId = randomUUID();
    const triage = { severity: 'minor', ownerPart: null };
    const hold = { reason: 'duplicate', memo: 'BUG-2와 같음' };
    const results = [
      await tools.runAssign(writer, { ...target, assigneeId }),
      await tools.runReassign(writer, { ...target, assigneeId }),
      await tools.runTriage(writer, { ...target, ...triage }),
      await tools.runHold(writer, { ...target, ...hold }),
      await tools.runReopen(writer, target),
    ];
    const scope = [STUB_USER_ID, params];
    expect(bugs.assign).toHaveBeenCalledWith(...scope, {
      assigneeId,
      via: AGENT,
    });
    expect(bugs.reassign).toHaveBeenCalledWith(...scope, { assigneeId }, AGENT);
    expect(kinds.triage).toHaveBeenCalledWith(...scope, triage, AGENT);
    expect(bugs.hold).toHaveBeenCalledWith(...scope, hold, AGENT);
    expect(bugs.reopen).toHaveBeenCalledWith(...scope, AGENT);
    for (const res of results) {
      expect(res).toMatchObject({ ok: true, data: { bugId: BUG_ID } });
      expect(JSON.stringify(res)).not.toContain(BUG.title);
    }
  });
});
