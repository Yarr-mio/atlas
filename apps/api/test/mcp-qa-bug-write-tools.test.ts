import { ErrorCode, type QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lastActivity, QaBugFixture } from './support/qa-bug-fixture.ts';
import { AGENT, QaMcpClient } from './support/qa-mcp-client.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const TITLE = '팀원이 쓴 제목';
const PR = {
  kind: 'github_pr',
  url: 'https://github.com/polaris/atlas/pull/1',
};
const BODY = {
  kind: 'bug',
  title: TITLE,
  featureArea: '홈',
  severity: 'major',
  urgent: true,
  deviceInfo: 'iPhone 17',
  reproSteps: '로그인 뒤 새로고침',
  links: [PR],
};

let b: QaBugFixture;
let mcp: QaMcpClient;
/** 보고한 member의 토큰 */
let reporter: string;
let reporterWriteOnly: string;
let reporterRead: string;
/** 담당 개발자 owner의 토큰 */
let dev: string;
let otherProject: string;

beforeAll(async () => {
  b = await QaBugFixture.start();
  mcp = new QaMcpClient(b);
  const { owner, member } = b.f;
  const both = ['read', 'qa:write'];
  reporter = await mcp.token(member.cookie, both);
  reporterWriteOnly = await mcp.token(member.cookie, ['qa:write']);
  reporterRead = await mcp.token(member.cookie, ['read']);
  dev = await mcp.token(owner.cookie, both);
  otherProject = await mcp.otherProjectToken(member.cookie);
}, CONTAINER_TIMEOUT_MS);

afterAll(() => b.stop());

describe('버그 리포트 초안 MCP 도구', () => {
  let draft: QaBugDetail;

  const writeDraft = async (extra: object = {}) => {
    const { id } = await b.ok('', b.f.member.cookie, {
      intent: 'draft',
      ...BODY,
      ...extra,
    });
    return b.detail(id);
  };

  beforeEach(async () => {
    draft = await writeDraft();
  });

  it('보낸 칸만 바꾸고 나머지 본문과 연결은 그대로 둔다', async () => {
    const sent = await mcp.ok(reporter, 'update_qa_bug_report_draft', {
      bugKey: draft.key,
      kind: 'bug',
      title: '고친 제목',
      deviceInfo: null,
    });
    expect(sent).toMatchObject({ bugId: draft.id, status: 'drafting' });
    const after = await b.detail(draft.id);
    expect(after.links).toHaveLength(1);
    expect({ ...after, updatedAt: null }).toEqual({
      ...draft,
      updatedAt: null,
      title: '고친 제목',
      deviceInfo: null,
    });
  });

  it('저장된 내용 그대로 올리고 담당자에게 알린다', async () => {
    const ready = await writeDraft({ assigneeId: b.f.owner.id });
    const target = { bugId: ready.id };
    const sent = await mcp.ok(reporter, 'submit_qa_bug_report', target);
    expect(sent.status).toBe('awaiting_fix');
    const after = await b.detail(ready.id);
    expect(after).toMatchObject({
      title: TITLE,
      reproSteps: BODY.reproSteps,
      urgent: true,
      assignee: { userId: b.f.owner.id },
    });
    expect(after.links).toEqual(ready.links);
    expect(lastActivity(after)?.via).toBe(AGENT);
    expect(
      await b.noticeCount(b.f.owner.cookie, 'qa_bug_assigned', ready.id),
    ).toBe(1);
    await mcp.refused(
      ErrorCode.RequestNotFound,
      reporter,
      'submit_qa_bug_report',
      target,
    );
  });

  it('필수 칸이 비었거나 남의 초안이면 올리지 않는다', async () => {
    const empty = await writeDraft({ severity: null });
    await mcp.refused(
      ErrorCode.QaBugSubmitInvalid,
      reporter,
      'submit_qa_bug_report',
      { bugId: empty.id },
    );
    expect(await b.detail(empty.id)).toEqual(empty);

    const byKey = { bugKey: draft.key };
    const byId = { bugId: draft.id };
    const change = { kind: 'bug', title: '남이 고침' };
    for (const [name, args] of [
      ['submit_qa_bug_report', {}],
      ['update_qa_bug_report_draft', change],
    ] as const) {
      await mcp.refused(ErrorCode.RequestNotFound, dev, name, {
        ...byKey,
        ...args,
      });
      await mcp.refused(ErrorCode.QaBugDraftForbidden, dev, name, {
        ...byId,
        ...args,
      });
    }
    expect(await b.detail(draft.id)).toEqual(draft);
  });
});

describe('올린 리포트의 본문 MCP 도구', () => {
  const change = { kind: 'bug', title: '고친 제목' };
  let bug: QaBugDetail;

  beforeEach(async () => {
    bug = await b.assigned('bug', BODY);
  });

  it('보고자가 보낸 칸만 바꾸고 바뀐 값과 via를 남긴다', async () => {
    const sent = await mcp.ok(reporter, 'update_qa_bug_report', {
      bugId: bug.id,
      ...change,
    });
    expect(sent.status).toBe(bug.status);
    const after = await b.detail(bug.id);
    expect(after).toMatchObject({
      title: change.title,
      reproSteps: BODY.reproSteps,
      deviceInfo: BODY.deviceInfo,
      urgent: true,
      links: bug.links,
    });
    expect(lastActivity(after)).toMatchObject({
      via: AGENT,
      detail: {
        type: 'edit',
        changes: [{ field: 'title', before: TITLE, after: change.title }],
      },
    });
    expect(await b.noticeCount(b.f.owner.cookie, 'qa_bug_edited', bug.id)).toBe(
      1,
    );
  });

  it('재현 필요인 리포트는 보완한 뒤에만 다시 올린다', async () => {
    const target = { bugId: bug.id };
    await mcp.ok(dev, 'request_qa_bug_repro', {
      ...target,
      reason: 'missing_info',
      memo: '기기 정보',
    });
    await mcp.refused(
      ErrorCode.QaBugSupplementMissing,
      reporter,
      'resubmit_qa_bug_report',
      target,
    );
    await mcp.ok(reporter, 'update_qa_bug_report', {
      ...target,
      kind: 'bug',
      deviceInfo: 'Pixel 10',
    });
    const sent = await mcp.ok(reporter, 'resubmit_qa_bug_report', target);
    expect(sent.status).toBe('awaiting_fix');
    expect(lastActivity(await b.detail(bug.id))).toMatchObject({
      via: AGENT,
      detail: { type: 'resubmit' },
    });
    expect(
      await b.noticeCount(b.f.owner.cookie, 'qa_bug_repro_supplied', bug.id),
    ).toBe(1);
  });

  it('보고자가 아니거나 종류나 상태가 다르면 거절한다', async () => {
    const target = { bugId: bug.id };
    await mcp.refused(
      ErrorCode.QaBugActionForbidden,
      dev,
      'update_qa_bug_report',
      { ...target, ...change },
    );
    await mcp.refused(
      ErrorCode.QaBugSubmitInvalid,
      reporter,
      'update_qa_bug_report',
      { ...target, kind: 'improvement', title: '제목' },
    );
    await mcp.refused(
      ErrorCode.QaBugStatusConflict,
      reporter,
      'resubmit_qa_bug_report',
      target,
    );
    expect(await b.detail(bug.id)).toEqual(bug);
  });

  it('쓰기 스코프와 프로젝트 제한을 지킨다', async () => {
    const target = { bugId: bug.id };
    for (const [name, args] of [
      ['update_qa_bug_report_draft', { ...target, ...change }],
      ['submit_qa_bug_report', target],
      ['update_qa_bug_report', { ...target, ...change }],
      ['resubmit_qa_bug_report', target],
    ] as const) {
      await mcp.refused('agent.scope_insufficient', reporterRead, name, args);
      await mcp.refused('agent.project_forbidden', otherProject, name, args);
    }
    expect(await b.detail(bug.id)).toEqual(bug);
  });

  it('응답과 감사 로그에 제목과 본문을 남기지 않는다', async () => {
    const audits = b.f.testDb.db.tenant(b.f.workspaceId).auditLog;
    await audits.deleteMany({ where: { action: 'agent.write' } });
    const receipt = await mcp.ok(reporterWriteOnly, 'update_qa_bug_report', {
      bugKey: bug.key,
      ...change,
    });
    const rows = await audits.findMany({ where: { action: 'agent.write' } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      viaClient: AGENT,
      metadata: { tool: 'update_qa_bug_report', bugId: bug.id },
    });
    for (const text of [JSON.stringify(receipt), JSON.stringify(rows)]) {
      expect(text).not.toContain(TITLE);
      expect(text).not.toContain(change.title);
    }
  });
});
