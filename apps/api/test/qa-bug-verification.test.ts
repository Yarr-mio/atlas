import type { QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lastActivity, QaBugFixture } from './support/qa-bug-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const FIX = { cause: '원인', action: '조치', extraAction: '다른 단계도 확인' };

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** 재검증 대기까지 진행한 버그 */
async function waitingBug(): Promise<QaBugDetail> {
  const bug = await t.assigned('bug');
  await t.ok(`/${bug.id}/start-fix`, t.f.owner.cookie, {});
  return t.ok(`/${bug.id}/fix`, t.f.owner.cookie, FIX);
}

describe('재검증 통과 메모', () => {
  it('메모를 환경과 함께 기록에 남기고 팀원이 다시 읽는다', async () => {
    const bug = await waitingBug();
    expect(bug.fixes[0]?.extraAction).toBe(FIX.extraAction);
    await t.ok(`/${bug.id}/reverify`, t.f.member.cookie, {
      result: 'pass',
      environment: 'dev',
      memo: ' 체크 유지 확인 ',
    });
    const saved = await t.detail(bug.id, t.f.teammate.cookie);
    expect(saved.status).toBe('done');
    expect(lastActivity(saved)).toMatchObject({
      actor: { userId: t.f.member.id },
      body: '재검증을 통과했습니다 · 환경 DEV · 체크 유지 확인',
    });
  });

  it.each([{}, { memo: '   ' }])(
    '메모가 없거나 공백이면 환경만 남긴다',
    async (memo) => {
      const bug = await waitingBug();
      const passed = await t.ok(`/${bug.id}/reverify`, t.f.member.cookie, {
        result: 'pass',
        environment: 'stg',
        ...memo,
      });
      expect(passed.status).toBe('done');
      expect(lastActivity(passed)?.body).toBe(
        '재검증을 통과했습니다 · 환경 STG',
      );
    },
  );
});
