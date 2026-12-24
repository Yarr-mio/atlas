import {
  type InboxList,
  InboxTargetType,
  type QaBugList,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import { lastActivity, QaBugFixture } from './support/qa-bug-fixture.ts';
import { OK } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const REQUEST = { reason: 'missing_info', memo: '기기 정보' };
const BODY = {
  kind: 'bug',
  title: '동의 풀림',
  featureArea: '홈',
  severity: 'minor',
};

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

describe('버그 리포트 긴급 표시', () => {
  it('심각도와 별개로 저장하고 목록과 상세에서 읽는다', async () => {
    const urgent = await t.submit('bug', { severity: 'minor', urgent: true });
    const plain = await t.submit('bug');
    expect(urgent).toMatchObject({ severity: 'minor', urgent: true });
    expect(plain.urgent).toBe(false);

    const response = await jsonRequest(t.url(), t.f.teammate.cookie);
    expect(response.status).toBe(OK);
    const { items } = (await response.json()) as QaBugList;
    const saved = new Map(items.map((item) => [item.id, item.urgent]));
    expect(saved.get(urgent.id)).toBe(true);
    expect(saved.get(plain.id)).toBe(false);
  });

  it('개선 제안은 긴급을 보내도 저장하지 않는다', async () => {
    const bug = await t.submit('improvement', { urgent: true });
    expect(bug.urgent).toBe(false);
  });

  it('담당 개발자의 알림에 긴급 여부를 싣는다', async () => {
    const urgent = await t.assigned('bug', { urgent: true });
    const plain = await t.assigned('bug');
    const response = await jsonRequest(
      `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/inbox?tab=open`,
      t.f.owner.cookie,
    );
    expect(response.status).toBe(OK);
    const { items } = (await response.json()) as InboxList;
    const saved = new Map(
      items.flatMap(({ target }) =>
        target.type === InboxTargetType.QaBug
          ? [[target.bugReportId, target.urgent] as const]
          : [],
      ),
    );
    expect(saved.get(urgent.id)).toBe(true);
    expect(saved.get(plain.id)).toBe(false);
  });

  it('보완에서 빠지면 유지하고 바꾸면 기록에 남긴다', async () => {
    const bug = await t.assigned('bug', { severity: 'minor', urgent: true });
    await t.ok(`/${bug.id}/needs-repro`, t.f.owner.cookie, REQUEST);
    const path = `/${bug.id}/supplement`;
    const kept = await t.ok(path, t.f.member.cookie, {
      ...BODY,
      title: '동의가 풀림',
    });
    expect(kept.urgent).toBe(true);

    const cleared = await t.ok(path, t.f.member.cookie, {
      ...BODY,
      title: '동의가 풀림',
      urgent: false,
    });
    expect(cleared.urgent).toBe(false);
    expect(lastActivity(cleared)?.detail).toEqual({
      type: 'supplement',
      changes: [{ field: 'urgent', before: 'urgent', after: null }],
    });
  });
});
