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
    ['needs-repro', { reason: 'not_reproducible', memo: '재현 안 됨' }],
    ['start-fix', {}],
    ['fix', { action: '조치' }],
    ['reverify', PASS],
    ['hold', { reason: 'duplicate', memo: '중복' }],
    ['reopen', undefined],
    ['comments', { body: '기록' }],
  ];

  async function listedIds(query: string): Promise<string[]> {
    const response = await jsonRequest(
      `${t.url()}?${query}`,
      t.f.member.cookie,
    );
    expect(response.status).toBe(OK);
    return ((await response.json()) as QaBugList).items.map(({ id }) => id);
  }

  it.each([
    ['임시 저장', { intent: 'draft' }],
    ['올리기', { intent: 'submit', featureArea: '홈', severity: 'major' }],
    ['필수 칸이 빈 올리기', { intent: 'submit' }],
  ])('%s 요청을 거절하고 장애 리포트 메뉴를 안내한다', async (_name, body) => {
    const before = await listedIds('filter=all');
    const response = await t.post('', t.f.member.cookie, {
      ...COMMON,
      ...body,
    });
    expect(response.status).toBe(FORBIDDEN);
    expect(((await response.json()) as { detail: string }).detail).toContain(
      '장애 리포트 메뉴',
    );
    expect(await listedIds('filter=all')).toEqual(before);
  });

  it('열림 목록에서만 빠지고 전체와 상태를 고른 목록에는 보인다', async () => {
    const bug = await t.submit('bug');
    const incident = await t.incident();
    const open = await listedIds('filter=open');
    expect(open).toContain(bug.id);
    expect(open).not.toContain(incident.id);
    for (const query of ['filter=all', 'status=awaiting_fix', '']) {
      expect(await listedIds(query)).toEqual(
        expect.arrayContaining([bug.id, incident.id]),
      );
    }
  });

  it('상세는 그대로 보이고 어떤 작업도 내용과 상태를 바꾸지 못한다', async () => {
    const stored = {
      ...INCIDENT,
      followUp: '원인 공유',
      urgentAction: '캐시 무효화',
    };
    const bug = await t.incident(stored);
    expect(bug).toMatchObject({ kind: 'incident', ...stored });
    const assign = { assigneeId: t.f.owner.id };
    for (const [action, body] of [
      ...WRITES,
      ['assign', assign] as const,
      ['reassign', assign] as const,
    ]) {
      const response = await t.post(
        `/${bug.id}/${action}`,
        t.f.member.cookie,
        body,
      );
      expect([action, response.status]).toEqual([action, FORBIDDEN]);
    }
    expect(await t.detail(bug.id)).toEqual(bug);
  });

  it('임시 저장한 장애와 장애로 바꾸는 수정은 거절한다', async () => {
    const update = (id: string, kind: string) =>
      jsonRequest(`${t.url()}/${id}`, t.f.member.cookie, {
        method: 'PATCH',
        body: { ...COMMON, kind, intent: 'draft' },
      });
    const incident = await t.incident({ title: '초안', status: 'drafting' });
    const bug = await t.ok('', t.f.member.cookie, {
      kind: 'bug',
      intent: 'draft',
      title: '초안',
    });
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
