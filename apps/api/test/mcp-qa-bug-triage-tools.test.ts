import { ErrorCode, type QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lastActivity, QaBugFixture } from './support/qa-bug-fixture.ts';
import { AGENT, QaMcpClient } from './support/qa-mcp-client.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const HOLD = { reason: 'next_release', memo: '다음 배포에서 확인' };

let b: QaBugFixture;
let mcp: QaMcpClient;
/** 보고한 member의 토큰 */
let reporter: string;
let reporterRead: string;
/** 담당을 지정한 teammate의 토큰 */
let assigner: string;
let otherProject: string;

beforeAll(async () => {
  b = await QaBugFixture.start();
  mcp = new QaMcpClient(b);
  const { member, teammate } = b.f;
  const both = ['read', 'qa:write'];
  reporter = await mcp.token(member.cookie, both);
  reporterRead = await mcp.token(member.cookie, ['read']);
  assigner = await mcp.token(teammate.cookie, both);
  otherProject = await mcp.otherProjectToken(member.cookie);
}, CONTAINER_TIMEOUT_MS);

afterAll(() => b.stop());

describe('버그 분류 MCP 도구', () => {
  let bug: QaBugDetail;

  beforeEach(async () => {
    bug = await b.submit('bug');
  });

  it('담당을 지정하고 바꾸면 알림과 via가 남는다', async () => {
    const { owner, teammate } = b.f;
    const target = { bugKey: bug.key };
    await mcp.ok(assigner, 'assign_qa_bug', {
      ...target,
      assigneeId: owner.id,
    });
    const assigned = await b.detail(bug.id);
    expect(assigned.assignee?.userId).toBe(owner.id);
    expect(lastActivity(assigned)?.via).toBe(AGENT);
    expect(await b.noticeCount(owner.cookie, 'qa_bug_assigned', bug.id)).toBe(
      1,
    );

    const next = { ...target, assigneeId: teammate.id };
    await mcp.refused(
      ErrorCode.QaBugStatusConflict,
      assigner,
      'assign_qa_bug',
      next,
    );
    await mcp.ok(reporter, 'reassign_qa_bug', next);
    const changed = await b.detail(bug.id);
    expect(changed.assignee?.userId).toBe(teammate.id);
    expect(lastActivity(changed)?.via).toBe(AGENT);
    expect(await b.noticeCount(owner.cookie, 'qa_bug_reassigned', bug.id)).toBe(
      1,
    );
  });

  it('팀원이 아닌 사람이나 담당이 없는 리포트의 담당 바꾸기는 거절한다', async () => {
    const target = { bugId: bug.id };
    await mcp.refused(
      ErrorCode.QaBugAssigneeInvalid,
      assigner,
      'assign_qa_bug',
      { ...target, assigneeId: bug.id },
    );
    await mcp.refused(
      ErrorCode.QaBugStatusConflict,
      assigner,
      'reassign_qa_bug',
      { ...target, assigneeId: b.f.owner.id },
    );
    expect(await b.detail(bug.id)).toEqual(bug);
  });

  it('심각도와 담당 파트에서 보낸 값만 바꾼다', async () => {
    const target = { bugId: bug.id };
    await mcp.ok(assigner, 'triage_qa_bug', {
      ...target,
      ownerPart: 'backend',
    });
    const after = await b.detail(bug.id);
    expect(after).toMatchObject({
      severity: bug.severity,
      ownerPart: 'backend',
    });
    expect(lastActivity(after)).toMatchObject({
      via: AGENT,
      detail: { type: 'triage', changes: [{ field: 'owner_part' }] },
    });
    await mcp.refused(ErrorCode.QaBugSubmitInvalid, assigner, 'triage_qa_bug', {
      ...target,
      severity: 'improvement',
    });
    expect(await b.detail(bug.id)).toEqual(after);
  });

  it('지정한 사람이 보류하고 다시 연다', async () => {
    const held = await b.assigned('bug');
    const target = { bugId: held.id };
    await mcp.refused(ErrorCode.QaBugActionForbidden, reporter, 'hold_qa_bug', {
      ...target,
      ...HOLD,
    });
    await mcp.refused(
      ErrorCode.QaBugStatusConflict,
      assigner,
      'reopen_qa_bug',
      target,
    );
    expect(await b.detail(held.id)).toEqual(held);

    const sent = await mcp.ok(assigner, 'hold_qa_bug', { ...target, ...HOLD });
    expect(sent.status).toBe('on_hold');
    const record = lastActivity(await b.detail(held.id));
    expect(record?.via).toBe(AGENT);
    expect(record?.body).toContain(HOLD.memo);
    expect(
      await b.noticeCount(b.f.member.cookie, 'qa_bug_on_hold', held.id),
    ).toBe(1);

    const opened = await mcp.ok(assigner, 'reopen_qa_bug', target);
    expect(opened.status).toBe('awaiting_fix');
    expect(lastActivity(await b.detail(held.id))?.via).toBe(AGENT);
  });

  it('쓰기 스코프와 프로젝트 제한을 지킨다', async () => {
    const target = { bugId: bug.id };
    const assignee = { ...target, assigneeId: b.f.owner.id };
    for (const [name, args] of [
      ['assign_qa_bug', assignee],
      ['reassign_qa_bug', assignee],
      ['triage_qa_bug', { ...target, severity: 'minor' }],
      ['hold_qa_bug', { ...target, ...HOLD }],
      ['reopen_qa_bug', target],
    ] as const) {
      await mcp.refused('agent.scope_insufficient', reporterRead, name, args);
      await mcp.refused('agent.project_forbidden', otherProject, name, args);
    }
    expect(await b.detail(bug.id)).toEqual(bug);
  });
});
