import { randomUUID } from 'node:crypto';
import { AgentScope, QA_BUG_VIA_MAX } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { QaBugStepRunner } from '@/mcp/core/qa-bug-step.ts';
import {
  STUB_PROJECT,
  STUB_USER_ID,
  stubGuard,
  stubPrincipal,
} from '@/mcp/testing/mcp-tool-stubs.ts';
import { QaBugFlowTools } from '@/mcp/tools/qa-bug-flow.tools.ts';
import type { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import type { AuditService } from '@/modules/workspace/audit.service.ts';

const { projectKey } = STUB_PROJECT;
const BUG_ID = randomUUID();
const AGENT = '노트북 에이전트';
const BUG = {
  id: BUG_ID,
  seq: 1,
  key: 'BUG-1',
  status: 'fixing',
  fixRound: 0,
  title: '남이 쓴 제목',
};
const writer = stubPrincipal(AgentScope.enum['qa:write']);

function setup(agentName: string | null = AGENT) {
  const written = () => vi.fn().mockResolvedValue(BUG);
  const bugs = {
    getBySeq: written(),
    startFix: written(),
    fix: written(),
    needsRepro: written(),
    comment: written(),
    assigneeOptions: vi.fn().mockResolvedValue([]),
  };
  const checkWrite = vi.fn().mockResolvedValue(null);
  const guard = stubGuard(checkWrite);
  const detail = bugs as unknown as QaBugDetailService;
  const tools = new QaBugFlowTools(
    guard,
    detail,
    new QaBugStepRunner(guard, detail, {
      agentName: vi.fn().mockResolvedValue(agentName),
    } as unknown as AuditService),
  );
  return { bugs, checkWrite, tools };
}

describe('QaBugFlowTools', () => {
  it('조회 하나와 쓰기 넷을 등록한다', () => {
    expect(
      setup()
        .tools.definitions()
        .map(({ name, readOnly }) => [name, readOnly]),
    ).toEqual([
      ['list_qa_bug_assignees', true],
      ['start_qa_bug_fix', false],
      ['record_qa_bug_fix', false],
      ['request_qa_bug_repro', false],
      ['create_qa_bug_comment', false],
    ]);
  });

  it('쓰기마다 에이전트 이름을 via로 넘기고 제목 없이 답한다', async () => {
    const { bugs, checkWrite, tools } = setup();
    const params = { ...STUB_PROJECT, bugId: BUG_ID };
    const target = { projectKey, bugKey: 'BUG-1' };
    const fix = { cause: '원인', action: '조치' };
    const repro = { reason: 'missing_info', memo: '기기 정보' };
    const comment = { body: '확인 중' };
    const results = [
      await tools.runStartFix(writer, target),
      await tools.runRecordFix(writer, { ...target, ...fix }),
      await tools.runRequestRepro(writer, { ...target, ...repro }),
      await tools.runComment(writer, { ...target, ...comment }),
    ];
    const via = AGENT;
    expect(bugs.startFix).toHaveBeenCalledWith(STUB_USER_ID, params, { via });
    expect(bugs.fix).toHaveBeenCalledWith(STUB_USER_ID, params, {
      ...fix,
      via,
    });
    expect(bugs.needsRepro).toHaveBeenCalledWith(STUB_USER_ID, params, {
      ...repro,
      via,
    });
    expect(bugs.comment).toHaveBeenCalledWith(STUB_USER_ID, params, {
      ...comment,
      via,
    });
    expect(checkWrite).toHaveBeenCalledTimes(results.length);
    expect(checkWrite).toHaveBeenCalledWith(
      writer,
      AgentScope.enum['qa:write'],
    );
    for (const res of results) {
      expect(res).toMatchObject({ ok: true, data: { bugId: BUG_ID } });
      expect(JSON.stringify(res)).not.toContain(BUG.title);
    }
  });

  it('긴 이름은 상한까지 자르고 이름이 없으면 MCP로 남긴다', async () => {
    const target = { projectKey, bugId: BUG_ID };
    const long = setup('가'.repeat(QA_BUG_VIA_MAX + 1));
    await long.tools.runStartFix(writer, target);
    expect(long.bugs.startFix.mock.calls[0]?.[2]).toEqual({
      via: '가'.repeat(QA_BUG_VIA_MAX),
    });
    const missing = setup(null);
    await missing.tools.runStartFix(writer, target);
    expect(missing.bugs.startFix.mock.calls[0]?.[2]).toEqual({ via: 'MCP' });
  });

  it('via를 직접 보내거나 대상을 빼면 쓰지 않는다', async () => {
    const { bugs, tools } = setup();
    await expect(
      tools.runStartFix(writer, { projectKey, bugId: BUG_ID, via: '사람' }),
    ).rejects.toThrow();
    const res = await tools.runStartFix(writer, { projectKey });
    expect(res).toMatchObject({ ok: false, code: 'agent.invalid_input' });
    expect(bugs.startFix).not.toHaveBeenCalled();
  });
});
