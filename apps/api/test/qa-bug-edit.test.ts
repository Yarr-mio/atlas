import { setTimeout } from 'node:timers/promises';
import { InboxKind, type QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CONFLICT,
  FORBIDDEN,
  lastActivity,
  QaBugFixture,
} from './support/qa-bug-fixture.ts';
import { CREATED, NOT_FOUND } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

/** 뒤에 보낸 요청이 나중에 줄 서도록 두는 간격 */
const QUEUE_GAP_MS = 100;
const REQUEST = { reason: 'missing_info', memo: '기기 확인' };
const FIX = { cause: '원인', action: '조치' };
const PASS = { result: 'pass', environment: 'stg' };
const HOLD = { reason: 'intended', memo: '의도된 동작' };
const BODY = {
  kind: 'bug',
  title: '동의가 풀림',
  featureArea: '홈',
  reproSteps: '가입 뒤 뒤로가기',
};
const STEPS = {
  awaiting_fix: [],
  fixing: [['start-fix', {}]],
  awaiting_reverify: [
    ['start-fix', {}],
    ['fix', FIX],
  ],
} as const;
const { qa_bug_edited: edited } = InboxKind.enum;

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** 보고 member, 지정 teammate, 담당 owner */
async function bugIn(status: keyof typeof STEPS): Promise<QaBugDetail> {
  const bug = await t.assigned('bug');
  for (const [action, body] of STEPS[status]) {
    await t.ok(`/${bug.id}/${action}`, t.f.owner.cookie, body);
  }
  return bug;
}

describe('올린 리포트의 제목과 본문 수정', () => {
  it.each(['awaiting_fix', 'fixing', 'awaiting_reverify'] as const)(
    '%s에서 보고자가 고치면 상태와 담당은 그대로이고 기록과 담당 개발자 알림이 남는다',
    async (status) => {
      const { owner, member, teammate } = t.f;
      const bug = await bugIn(status);
      const saved = await t.ok(`/${bug.id}/supplement`, member.cookie, BODY);
      expect(saved).toMatchObject({
        title: BODY.title,
        reproSteps: BODY.reproSteps,
        severity: 'major',
        status,
        assignee: { userId: owner.id },
      });
      expect(lastActivity(saved)).toMatchObject({
        actor: { userId: member.id },
        body: '리포트 본문을 고쳤습니다',
        detail: {
          type: 'edit',
          changes: [
            { field: 'title', before: '동의 풀림', after: BODY.title },
            { field: 'repro_steps', before: null, after: BODY.reproSteps },
          ],
        },
      });
      expect(await t.noticeCount(owner.cookie, edited, bug.id)).toBe(1);
      expect(await t.noticeCount(member.cookie, edited, bug.id)).toBe(0);
      expect(await t.noticeCount(teammate.cookie, edited, bug.id)).toBe(0);
    },
  );

  it('값이 그대로면 기록과 알림이 없고 여러 번 고쳐도 알림은 한 건이다', async () => {
    const { owner, member } = t.f;
    const bug = await t.assigned('bug');
    const path = `/${bug.id}/supplement`;
    const same = await t.ok(path, member.cookie, {
      kind: 'bug',
      title: bug.title,
      featureArea: bug.featureArea,
    });
    expect(same.activities).toHaveLength(bug.activities.length);
    expect(await t.noticeCount(owner.cookie, edited, bug.id)).toBe(0);

    await t.ok(path, member.cookie, BODY);
    await t.f.testDb.db.tenant(t.f.workspaceId).inboxItem.updateMany({
      where: { bugReportId: bug.id },
      data: { resolvedAt: new Date() },
    });
    expect(await t.noticeCount(owner.cookie, edited, bug.id)).toBe(0);
    await t.ok(path, member.cookie, { ...BODY, title: '동의 해제' });
    await t.ok(path, member.cookie, { ...BODY, title: '동의 풀림 다시' });
    expect(await t.noticeCount(owner.cookie, edited, bug.id)).toBe(1);
  });

  it('담당이 없거나 보고자가 담당이거나 재현 필요면 알리지 않는다', async () => {
    const { owner, member, teammate } = t.f;
    const unassigned = await t.submit('bug');
    const own = await t.submit('bug');
    await t.ok(`/${own.id}/assign`, teammate.cookie, { assigneeId: member.id });
    const asked = await t.assigned('bug');
    await t.ok(`/${asked.id}/needs-repro`, owner.cookie, REQUEST);
    for (const { id } of [unassigned, own, asked]) {
      const saved = await t.ok(`/${id}/supplement`, member.cookie, BODY);
      expect(saved.title).toBe(BODY.title);
      for (const { cookie } of [owner, member, teammate]) {
        expect(await t.noticeCount(cookie, edited, id)).toBe(0);
      }
    }
    expect(lastActivity(await t.detail(asked.id))).toMatchObject({
      body: '재현 정보를 보완했습니다',
      detail: { type: 'supplement' },
    });
  });

  it('보고자가 아니거나 작성 중, 완료, 보류, 장애 종류면 거절한다', async () => {
    const { owner, member, teammate } = t.f;
    const bug = await t.assigned('bug');
    for (const { cookie } of [owner, teammate]) {
      await t.rejects(FORBIDDEN, `/${bug.id}/supplement`, cookie, BODY);
    }
    await t.ok(`/${bug.id}/hold`, teammate.cookie, HOLD);
    await t.rejects(CONFLICT, `/${bug.id}/supplement`, member.cookie, BODY);

    const done = await bugIn('awaiting_reverify');
    await t.ok(`/${done.id}/reverify`, member.cookie, PASS);
    await t.rejects(CONFLICT, `/${done.id}/supplement`, member.cookie, BODY);

    const draft = await t.submit('bug', { intent: 'draft' });
    await t.rejects(NOT_FOUND, `/${draft.id}/supplement`, member.cookie, BODY);
    const incident = await t.incident();
    await t.rejects(FORBIDDEN, `/${incident.id}/supplement`, member.cookie, {
      ...BODY,
      kind: 'incident',
    });
  });

  it('같은 때 다른 팀원이 고친 심각도를 옛 값으로 되돌리지 않는다', async () => {
    const { owner, member } = t.f;
    const bug = await t.assigned('bug');
    const [triaged, saved] = await t.whileRowLocked(bug.id, () => [
      t.post(`/${bug.id}/triage`, owner.cookie, { severity: 'critical' }),
      setTimeout(QUEUE_GAP_MS).then(() =>
        t.post(`/${bug.id}/supplement`, member.cookie, BODY),
      ),
    ]);
    expect(triaged?.status).toBe(CREATED);
    expect(saved?.status).toBe(CONFLICT);
    const last = await t.detail(bug.id);
    expect(last).toMatchObject({ severity: 'critical', title: bug.title });
    expect(lastActivity(last)?.detail?.type).toBe('triage');
  });
});
