import type { QaCaseList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { QaBugFixture } from './support/qa-bug-fixture.ts';
import { callQa, createQaCase } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

function newCase(name: string) {
  return createQaCase(t.f, t.f.member.cookie, {
    name,
    assigneeIds: [t.f.member.id],
  });
}

describe('목록의 열린 버그 수', () => {
  it('QA 건마다 작성 중, 완료, 보류와 장애 종류를 뺀 리포트를 센다', async () => {
    const qaCase = await newCase('버그 수');
    const none = await newCase('버그 없음');
    const inCase = { qaCaseId: qaCase.id };
    await t.submit('bug', inCase);
    await t.submit('improvement', inCase);
    await t.incident(inCase);
    const held = await t.submit('bug', inCase);
    await t.ok(`/${held.id}/hold`, t.f.teammate.cookie, {
      reason: 'duplicate',
      memo: '중복',
    });
    await t.ok('', t.f.member.cookie, {
      intent: 'draft',
      kind: 'bug',
      title: '초안',
      ...inCase,
    });

    const response = await callQa(t.f, '', t.f.member.cookie);
    const { items } = (await response.json()) as QaCaseList;
    const countOf = (id: string) =>
      items.find((item) => item.id === id)?.openBugCount;
    expect(countOf(qaCase.id)).toBe(2);
    expect(countOf(none.id)).toBe(0);
  });
});
