import { InboxKind } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import {
  CONFLICT,
  FORBIDDEN,
  lastActivity,
  QaBugFixture,
} from './support/qa-bug-fixture.ts';
import { BAD_REQUEST, NOT_FOUND } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const REQUEST = { reason: 'not_reproducible', memo: '진입 경로를 알려 주세요' };
const BODY = {
  kind: 'bug',
  title: '동의 풀림',
  featureArea: '홈',
  severity: 'major',
  reproSteps: '1. 가입 2. 뒤로가기',
};
const { qa_bug_needs_repro: needsRepro, qa_bug_repro_supplied: supplied } =
  InboxKind.enum;

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

async function requested() {
  const bug = await t.assigned('bug', { reproSteps: '가입' });
  return t.ok(`/${bug.id}/needs-repro`, t.f.owner.cookie, REQUEST);
}

describe('재현 정보 보완', () => {
  it('요청하면 이유와 메모가 남고 보고자에게만 알린다', async () => {
    const bug = await requested();
    expect(bug.status).toBe('needs_repro');
    expect(lastActivity(bug)).toMatchObject({
      actor: { userId: t.f.owner.id },
      body: `재현 필요 · 재현 불가 · ${REQUEST.memo}`,
      detail: { type: 'repro_request', ...REQUEST },
    });
    expect(await t.noticeCount(t.f.member.cookie, needsRepro, bug.id)).toBe(1);
    expect(await t.noticeCount(t.f.owner.cookie, needsRepro, bug.id)).toBe(0);
  });

  it('이유나 메모가 없으면 거절한다', async () => {
    const bug = await t.assigned('bug');
    const path = `/${bug.id}/needs-repro`;
    for (const body of [
      { memo: '메모' },
      { reason: 'missing_info', memo: ' ' },
      { reason: 'etc', memo: '메모' },
    ]) {
      await t.rejects(BAD_REQUEST, path, t.f.owner.cookie, body);
    }
  });

  it('보완하면 이전 값과 바뀐 값이 남고 다시 올리면 담당 개발자에게 알린다', async () => {
    const bug = await requested();
    const saved = await t.ok(`/${bug.id}/supplement`, t.f.member.cookie, {
      ...BODY,
      environment: 'stg',
    });
    expect(saved.status).toBe('needs_repro');
    expect(saved.reproSteps).toBe(BODY.reproSteps);
    expect(lastActivity(saved)?.detail).toEqual({
      type: 'supplement',
      changes: [
        { field: 'environment', before: null, after: 'stg' },
        { field: 'repro_steps', before: '가입', after: BODY.reproSteps },
      ],
    });
    expect(await t.noticeCount(t.f.owner.cookie, supplied, bug.id)).toBe(0);

    const again = await t.ok(`/${bug.id}/resubmit`, t.f.member.cookie);
    expect(again.status).toBe('awaiting_fix');
    expect(again.assignee?.userId).toBe(t.f.owner.id);
    expect(lastActivity(again)?.body).toBe('보완한 리포트를 다시 올렸습니다');
    expect(await t.noticeCount(t.f.owner.cookie, supplied, bug.id)).toBe(1);
    expect(await t.noticeCount(t.f.member.cookie, supplied, bug.id)).toBe(0);

    const fixing = await t.ok(`/${bug.id}/start-fix`, t.f.owner.cookie, {});
    expect(fixing.status).toBe('fixing');
  });

  it('보완 없이 다시 올리면 거절하고 기록으로 답하면 받는다', async () => {
    const bug = await requested();
    const path = `/${bug.id}/resubmit`;
    await t.rejects(BAD_REQUEST, path, t.f.member.cookie);
    const same = await t.ok(`/${bug.id}/supplement`, t.f.member.cookie, {
      ...BODY,
      reproSteps: '가입',
    });
    expect(same.activities).toHaveLength(bug.activities.length);
    await t.ok(`/${bug.id}/comments`, t.f.teammate.cookie, { body: '저도 봄' });
    await t.rejects(BAD_REQUEST, path, t.f.member.cookie);
    await t.ok(`/${bug.id}/comments`, t.f.member.cookie, {
      body: '홈에서 진입',
    });
    expect((await t.ok(path, t.f.member.cookie)).status).toBe('awaiting_fix');

    await t.ok(`/${bug.id}/needs-repro`, t.f.owner.cookie, REQUEST);
    await t.rejects(BAD_REQUEST, path, t.f.member.cookie);
  });

  it('보내지 않은 연결은 유지하고 보낸 연결만 바꾼다', async () => {
    const link = {
      kind: 'github_pr',
      url: 'https://github.com/polaris/atlas/pull/1',
    };
    const bug = await t.assigned('bug', { links: [link] });
    await t.ok(`/${bug.id}/needs-repro`, t.f.owner.cookie, REQUEST);
    const path = `/${bug.id}/supplement`;
    const kept = await t.ok(path, t.f.member.cookie, BODY);
    expect(kept.links).toHaveLength(1);
    const cleared = await t.ok(path, t.f.member.cookie, { ...BODY, links: [] });
    expect(cleared.links).toHaveLength(0);
    expect(lastActivity(cleared)?.detail).toEqual({
      type: 'supplement',
      changes: [{ field: 'links', before: 'polaris/atlas#1', after: null }],
    });
  });

  it('보고자가 아니거나 상태, 종류, 필수 칸이 맞지 않으면 거절한다', async () => {
    const waiting = await t.assigned('bug');
    await t.rejects(
      CONFLICT,
      `/${waiting.id}/supplement`,
      t.f.member.cookie,
      BODY,
    );
    await t.rejects(CONFLICT, `/${waiting.id}/resubmit`, t.f.member.cookie);

    const bug = await requested();
    const path = `/${bug.id}/supplement`;
    for (const { cookie } of [t.f.owner, t.f.teammate]) {
      await t.rejects(FORBIDDEN, path, cookie, BODY);
      await t.rejects(FORBIDDEN, `/${bug.id}/resubmit`, cookie);
    }
    await t.rejects(BAD_REQUEST, path, t.f.member.cookie, {
      ...BODY,
      kind: 'incident',
    });
    await t.rejects(BAD_REQUEST, path, t.f.member.cookie, {
      ...BODY,
      featureArea: null,
    });
  });

  it('다른 팀에서는 없는 것으로 답한다', async () => {
    const bug = await requested();
    for (const action of ['supplement', 'resubmit']) {
      const url = `${t.url(t.f.otherWs)}/${bug.id}/${action}`;
      const response = await jsonRequest(url, t.f.otherTeamMember.cookie, {
        method: 'POST',
        body: BODY,
      });
      expect(response.status).toBe(NOT_FOUND);
    }
  });
});
