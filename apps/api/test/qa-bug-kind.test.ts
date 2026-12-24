import { InboxKind } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CONFLICT,
  FORBIDDEN,
  lastActivity,
  QaBugFixture,
} from './support/qa-bug-fixture.ts';
import { BAD_REQUEST, OTHER_PROJECT_KEY } from './support/qa-case-fixture.ts';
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

async function devDoc(projectKey?: string): Promise<string> {
  const tenant = t.f.testDb.db.tenant(t.f.workspaceId);
  const project = await tenant.project.findFirstOrThrow({
    where: { key: projectKey ?? 'ATLAS' },
  });
  const doc = await tenant.devDoc.create({
    data: {
      workspaceId: t.f.workspaceId,
      projectId: project.id,
      slug: `deploy-${projectKey ?? 'atlas'}`,
      title: '배포 체크리스트',
      fileName: `deploy-${projectKey ?? 'atlas'}.md`,
      createdBy: t.f.owner.id,
    },
  });
  return doc.id;
}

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
  it('QA 건 없이 올리고 긴급 조치를 적으면 지정한 뒤에도 수정 중이다', async () => {
    const plain = await t.submit('incident', INCIDENT);
    expect(plain).toMatchObject({
      qaCaseId: null,
      status: 'awaiting_fix',
      ...INCIDENT,
    });

    const urgent = await t.submit('incident', { urgentAction: '캐시 무효화' });
    expect(urgent.status).toBe('fixing');
    expect(lastActivity(urgent)?.detail).toMatchObject({
      type: 'urgent_action',
    });
    const assigned = await t.ok(`/${urgent.id}/assign`, t.f.teammate.cookie, {
      assigneeId: t.f.owner.id,
    });
    expect(assigned.status).toBe('fixing');
    const reassigned = await t.ok(
      `/${urgent.id}/reassign`,
      t.f.teammate.cookie,
      { assigneeId: t.f.member.id },
    );
    expect(reassigned.status).toBe('fixing');
  });

  it('긴급 조치만 기록하면 수정 중, 근본 조치를 기록하면 재검증 대기다', async () => {
    const bug = await t.assigned('incident', INCIDENT);
    const path = `/${bug.id}`;
    await t.rejects(FORBIDDEN, `${path}/urgent-action`, t.f.member.cookie, {
      action: '캐시',
    });
    const first = await t.ok(`${path}/urgent-action`, t.f.owner.cookie, {
      action: '캐시 무효화',
    });
    expect(first.status).toBe('fixing');
    const second = await t.ok(`${path}/urgent-action`, t.f.owner.cookie, {
      action: '재배포',
    });
    expect(second).toMatchObject({
      status: 'fixing',
      urgentAction: '재배포',
      rootAction: null,
      fixRound: 0,
    });
    expect(lastActivity(second)?.detail).toEqual({
      type: 'urgent_action',
      changes: [
        { field: 'urgent_action', before: '캐시 무효화', after: '재배포' },
      ],
    });

    const root = await t.ok(`${path}/fix`, t.f.owner.cookie, {
      action: '번들 확인 단계 추가',
    });
    expect(root).toMatchObject({
      status: 'awaiting_reverify',
      rootAction: '번들 확인 단계 추가',
      fixRound: 1,
    });
    expect(lastActivity(root)?.body).toContain('근본 조치를 기록했습니다');
    await t.rejects(CONFLICT, `${path}/urgent-action`, t.f.owner.cookie, {
      action: '또',
    });
    const passed = await t.ok(`${path}/reverify`, t.f.member.cookie, PASS);
    expect(passed.status).toBe('done');
  });

  it('후속 절차 문서만 바꾸고 다른 연결과 다른 프로젝트 문서는 지킨다', async () => {
    const bug = await t.submit('incident', {
      links: [
        { kind: 'github_pr', url: 'https://github.com/polaris/atlas/pull/2' },
      ],
    });
    const path = `/${bug.id}/follow-up-docs`;
    const docId = await devDoc();
    const linked = await t.ok(path, t.f.teammate.cookie, {
      devDocIds: [docId],
    });
    expect(linked.links.map(({ kind }) => kind)).toEqual([
      'github_pr',
      'dev_doc',
    ]);
    expect(lastActivity(linked)?.body).toContain('배포 체크리스트 연결');
    await t.rejects(BAD_REQUEST, path, t.f.teammate.cookie, {
      devDocIds: [docId, await devDoc(OTHER_PROJECT_KEY)],
    });
    const cleared = await t.ok(path, t.f.teammate.cookie, { devDocIds: [] });
    expect(cleared.links.map(({ kind }) => kind)).toEqual(['github_pr']);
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
