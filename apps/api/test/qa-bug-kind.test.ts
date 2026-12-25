import { InboxKind, type QaBugList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  FORBIDDEN,
  lastActivity,
  QaBugFixture,
} from './support/qa-bug-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import { BAD_REQUEST, OK } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const { qa_bug_reverify: reverify, qa_bug_reopened: reopened } = InboxKind.enum;
const PASS = { result: 'pass', environment: 'stg' };
const FAIL = { result: 'fail', environment: 'stg', memo: '아직 남음' };
const IMPROVEMENT = {
  currentUi: '저장한 순서',
  wantedChange: '정렬 고르기',
  requestReason: '피드백 3건',
  keepImpact: '찾기 어려움',
  expectedAfter: '바로 찾음',
};
const INCIDENT = { symptom: '번들 미반영', impactScope: '전체 사용자' };

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

describe('개선 제안', () => {
  it('심각도는 무엇을 보내도 Improvement이고 전용 칸을 저장한다', async () => {
    const bug = await t.submit('improvement', {
      severity: 'critical',
      ...IMPROVEMENT,
    });
    expect(bug).toMatchObject({
      kind: 'improvement',
      severity: 'improvement',
      status: 'awaiting_fix',
      ...IMPROVEMENT,
    });
  });

  it('원인 없이 반영을 기록하고 실패하면 수정 대기, 통과하면 완료된다', async () => {
    const bug = await t.assigned('improvement', IMPROVEMENT);
    const path = `/${bug.id}`;
    await t.ok(`${path}/start-fix`, t.f.owner.cookie, {});
    const fixed = await t.ok(`${path}/fix`, t.f.owner.cookie, {
      action: '정렬 추가',
    });
    expect(fixed.status).toBe('awaiting_reverify');
    expect(fixed.fixes[0]).toMatchObject({
      cause: '',
      action: '정렬 추가',
      verifier: { userId: t.f.member.id },
    });
    expect(lastActivity(fixed)?.body).toContain('수정함 · 1차 반영');
    expect(await t.noticeCount(t.f.member.cookie, reverify, bug.id)).toBe(1);

    const failed = await t.ok(`${path}/reverify`, t.f.member.cookie, FAIL);
    expect(failed.status).toBe('awaiting_fix');
    expect(failed.reopened).toBe(true);
    expect(await t.noticeCount(t.f.owner.cookie, reopened, bug.id)).toBe(1);

    await t.ok(`${path}/start-fix`, t.f.owner.cookie, {});
    await t.ok(`${path}/fix`, t.f.owner.cookie, { action: '이름순 추가' });
    const passed = await t.ok(`${path}/reverify`, t.f.member.cookie, PASS);
    expect(passed.status).toBe('done');
  });
});

describe('장애', () => {
  const COMMON = { kind: 'incident', title: '바꾼 제목' };
  const WRITES: readonly [action: string, body: unknown][] = [
    ['supplement', { ...COMMON, featureArea: '홈', severity: 'minor' }],
    ['resubmit', undefined],
    ['urgent-action', { action: '재배포' }],
    ['follow-up-docs', { devDocIds: [] }],
    ['needs-repro', { reason: 'not_reproducible', memo: '재현 안 됨' }],
    ['start-fix', {}],
    ['fix', { action: '조치' }],
    ['reverify', PASS],
    ['hold', { reason: 'duplicate', memo: '중복' }],
    ['reopen', undefined],
    ['comments', { body: '기록' }],
  ];

  it('목록과 상세는 그대로 보이고 어떤 작업도 내용과 상태를 바꾸지 못한다', async () => {
    const bug = await t.submit('incident', {
      ...INCIDENT,
      urgentAction: '캐시 무효화',
    });
    const path = `/${bug.id}`;
    const assign = { assigneeId: t.f.owner.id };
    for (const [action, body] of [
      ...WRITES,
      ['assign', assign] as const,
      ['reassign', assign] as const,
    ]) {
      const response = await t.post(
        `${path}/${action}`,
        t.f.member.cookie,
        body,
      );
      expect([action, response.status]).toEqual([action, FORBIDDEN]);
    }
    expect(await t.detail(bug.id)).toEqual(bug);
    const list = await jsonRequest(`${t.url()}?filter=all`, t.f.owner.cookie);
    expect(((await list.json()) as QaBugList).items).toContainEqual(
      expect.objectContaining({ id: bug.id, ...INCIDENT }),
    );
  });

  it('임시 저장한 장애와 장애로 바꾸는 수정은 거절한다', async () => {
    const draftOf = (kind: 'bug' | 'incident') =>
      t.ok('', t.f.member.cookie, { kind, intent: 'draft', title: '초안' });
    const update = (id: string, kind: string) =>
      jsonRequest(`${t.url()}/${id}`, t.f.member.cookie, {
        method: 'PATCH',
        body: { ...COMMON, kind, intent: 'draft' },
      });
    const incident = await draftOf('incident');
    const bug = await draftOf('bug');
    for (const [id, kind] of [
      [incident.id, 'incident'],
      [incident.id, 'bug'],
      [bug.id, 'incident'],
    ] as const) {
      expect((await update(id, kind)).status).toBe(FORBIDDEN);
    }
    expect((await t.detail(incident.id)).title).toBe('초안');
    expect((await update(bug.id, 'bug')).status).toBe(OK);
  });

  it('장애가 아니면 긴급 조치와 후속 절차를 거절한다', async () => {
    const bug = await t.assigned('bug');
    await t.rejects(FORBIDDEN, `/${bug.id}/urgent-action`, t.f.owner.cookie, {
      action: '조치',
    });
    await t.rejects(FORBIDDEN, `/${bug.id}/follow-up-docs`, t.f.owner.cookie, {
      devDocIds: [],
    });
  });
});

describe('2차 테스트 요청 대상과 수행자', () => {
  async function fixedBug(verifierId?: string) {
    const bug = await t.assigned('bug');
    await t.ok(`/${bug.id}/start-fix`, t.f.owner.cookie, {});
    return t.ok(`/${bug.id}/fix`, t.f.owner.cookie, {
      cause: '원인',
      action: '조치',
      ...(verifierId === undefined ? {} : { verifierId }),
    });
  }

  it('고른 팀원에게만 요청을 알리고 다른 팀원도 결과를 기록한다', async () => {
    const bug = await fixedBug(t.f.teammate.id);
    expect(bug.fixes[0]?.verifier.userId).toBe(t.f.teammate.id);
    expect(await t.noticeCount(t.f.teammate.cookie, reverify, bug.id)).toBe(1);
    expect(await t.noticeCount(t.f.member.cookie, reverify, bug.id)).toBe(0);
    const failed = await t.ok(`/${bug.id}/reverify`, t.f.member.cookie, FAIL);
    expect(failed.fixes[0]).toMatchObject({
      verifier: { userId: t.f.teammate.id },
      failBy: { userId: t.f.member.id },
    });
  });

  it('담당 개발자는 요청 대상일 때만 자기 수정을 테스트한다', async () => {
    const other = await fixedBug();
    await t.rejects(FORBIDDEN, `/${other.id}/reverify`, t.f.owner.cookie, PASS);
    const self = await fixedBug(t.f.owner.id);
    const passed = await t.ok(`/${self.id}/reverify`, t.f.owner.cookie, PASS);
    expect(passed.status).toBe('done');
  });

  it('다른 팀 사람에게 요청하거나 버그의 원인이 없으면 거절한다', async () => {
    const bug = await t.assigned('bug');
    await t.ok(`/${bug.id}/start-fix`, t.f.owner.cookie, {});
    const path = `/${bug.id}/fix`;
    await t.rejects(BAD_REQUEST, path, t.f.owner.cookie, { action: '조치' });
    await t.rejects(BAD_REQUEST, path, t.f.owner.cookie, {
      cause: '원인',
      action: '조치',
      verifierId: t.f.otherTeamMember.id,
    });
    expect((await t.detail(bug.id)).status).toBe('fixing');
  });
});
