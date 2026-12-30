import { ErrorCode, type QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lastActivity, QaBugFixture } from './support/qa-bug-fixture.ts';
import { AGENT, QaMcpClient } from './support/qa-mcp-client.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const TITLE = '팀원이 쓴 제목';
const FIX = { cause: '세션 만료', action: '토큰 갱신 추가' };

let b: QaBugFixture;
let mcp: QaMcpClient;
/** 담당 개발자 owner의 토큰 */
let dev: string;
let devWriteOnly: string;
let devRead: string;
/** 보고한 member의 토큰 */
let reporter: string;
let otherProject: string;

beforeAll(async () => {
  b = await QaBugFixture.start();
  mcp = new QaMcpClient(b);
  const { owner, member } = b.f;
  dev = await mcp.token(owner.cookie, ['read', 'qa:write']);
  devWriteOnly = await mcp.token(owner.cookie, ['qa:write']);
  devRead = await mcp.token(owner.cookie, ['read']);
  reporter = await mcp.token(member.cookie, ['read', 'qa:write']);
  otherProject = await mcp.otherProjectToken(owner.cookie);
}, CONTAINER_TIMEOUT_MS);

afterAll(() => b.stop());

describe('QA 버그 처리 MCP 도구', () => {
  let bug: QaBugDetail;

  beforeEach(async () => {
    bug = await b.assigned('bug', { title: TITLE });
  });

  it('담당 개발자가 수정을 시작하고 해결을 기록하면 via가 남는다', async () => {
    const started = await mcp.ok(dev, 'start_qa_bug_fix', { bugKey: bug.key });
    expect(started).toMatchObject({ bugId: bug.id, status: 'fixing' });
    expect(lastActivity(await b.detail(bug.id))).toMatchObject({
      via: AGENT,
      actor: { userId: b.f.owner.id },
    });

    const fixed = await mcp.ok(dev, 'record_qa_bug_fix', {
      bugId: bug.id,
      ...FIX,
    });
    expect(fixed).toMatchObject({ status: 'awaiting_reverify', fixRound: 1 });
    const after = await b.detail(bug.id);
    expect(after.fixes).toEqual([
      expect.objectContaining({
        ...FIX,
        via: AGENT,
      }),
    ]);
    expect(after.fixes[0]?.verifier.userId).toBe(b.f.member.id);
    expect(
      await b.noticeCount(b.f.member.cookie, 'qa_bug_reverify', bug.id),
    ).toBe(1);
  });

  it('재현 필요로 돌려보내고 다시 수정을 시작한다', async () => {
    const memo = '기기 정보가 필요함';
    const sent = await mcp.ok(dev, 'request_qa_bug_repro', {
      seq: bug.seq,
      reason: 'missing_info',
      memo,
    });
    expect(sent.status).toBe('needs_repro');
    const record = lastActivity(await b.detail(bug.id));
    expect(record?.via).toBe(AGENT);
    expect(record?.body).toContain(memo);
    const again = await mcp.ok(dev, 'start_qa_bug_fix', { bugId: bug.id });
    expect(again.status).toBe('fixing');
  });

  it('담당 개발자가 아니면 처리를 거절하고 댓글은 받는다', async () => {
    const target = { bugId: bug.id };
    const forbidden = ErrorCode.QaBugActionForbidden;
    await mcp.refused(forbidden, reporter, 'start_qa_bug_fix', target);
    await mcp.refused(forbidden, reporter, 'record_qa_bug_fix', {
      ...target,
      ...FIX,
    });
    await mcp.refused(forbidden, reporter, 'request_qa_bug_repro', {
      ...target,
      reason: 'missing_info',
      memo: '메모',
    });
    expect(await b.detail(bug.id)).toEqual(bug);

    const body = '재현 경로 확인';
    const sent = await mcp.ok(reporter, 'create_qa_bug_comment', {
      ...target,
      body,
    });
    expect(sent.status).toBe(bug.status);
    expect(lastActivity(await b.detail(bug.id))).toMatchObject({
      via: AGENT,
      body,
    });
  });

  it('상태가 맞지 않거나 원인이 없으면 거절하고 그대로 둔다', async () => {
    const target = { bugId: bug.id };
    await mcp.refused(ErrorCode.QaBugStatusConflict, dev, 'record_qa_bug_fix', {
      ...target,
      ...FIX,
    });
    expect(await b.detail(bug.id)).toEqual(bug);

    await mcp.ok(dev, 'start_qa_bug_fix', target);
    const fixing = await b.detail(bug.id);
    await mcp.refused(
      ErrorCode.QaBugStatusConflict,
      dev,
      'start_qa_bug_fix',
      target,
    );
    await mcp.refused(ErrorCode.QaBugFixInvalid, dev, 'record_qa_bug_fix', {
      ...target,
      action: '원인 없이 조치만',
    });
    expect(await b.detail(bug.id)).toEqual(fixing);
  });

  it('쓰기 스코프와 프로젝트 제한을 지킨다', async () => {
    const target = { bugId: bug.id };
    for (const [name, args] of [
      ['start_qa_bug_fix', target],
      ['record_qa_bug_fix', { ...target, ...FIX }],
      [
        'request_qa_bug_repro',
        { ...target, reason: 'missing_info', memo: '메모' },
      ],
      ['create_qa_bug_comment', { ...target, body: '댓글' }],
    ] as const) {
      await mcp.refused('agent.scope_insufficient', devRead, name, args);
      await mcp.refused('agent.project_forbidden', otherProject, name, args);
    }
    expect(await b.detail(bug.id)).toEqual(bug);
  });

  it('read가 없는 토큰에는 제목을 주지 않고 감사 로그에 버그 ID만 남긴다', async () => {
    const audits = b.f.testDb.db.tenant(b.f.workspaceId).auditLog;
    await audits.deleteMany({ where: { action: 'agent.write' } });
    const receipt = await mcp.ok(devWriteOnly, 'start_qa_bug_fix', {
      bugKey: bug.key,
    });
    expect(receipt.key).toBe(bug.key);
    expect(JSON.stringify(receipt)).not.toContain(TITLE);

    const [row, ...rest] = await audits.findMany({
      where: { action: 'agent.write' },
    });
    expect(rest).toHaveLength(0);
    expect(row).toMatchObject({
      actorUserId: b.f.owner.id,
      viaClient: AGENT,
      metadata: { tool: 'start_qa_bug_fix', bugId: bug.id },
    });
    expect(JSON.stringify(row)).not.toContain(TITLE);
  });
});
