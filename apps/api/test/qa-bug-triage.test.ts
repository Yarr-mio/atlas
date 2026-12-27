import type { QaBugDetail } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { jsonRequest } from './support/json-request.ts';
import {
  CONFLICT,
  FORBIDDEN,
  lastActivity,
  QaBugFixture,
} from './support/qa-bug-fixture.ts';
import { BAD_REQUEST, NOT_FOUND, OK } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const REQUEST = { reason: 'missing_info', memo: '기기 확인' };
const HOLD = { reason: 'intended', memo: '의도된 동작' };
const BODY = {
  kind: 'bug',
  title: '동의 풀림',
  featureArea: '홈',
  severity: 'major',
};

let t: QaBugFixture;

beforeAll(async () => {
  t = await QaBugFixture.start();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** 보고 member, 지정 teammate, 담당 owner */
async function needsRepro(): Promise<QaBugDetail> {
  const bug = await t.assigned('bug');
  return t.ok(`/${bug.id}/needs-repro`, t.f.owner.cookie, REQUEST);
}

async function patchDraft(id: string, body: Record<string, unknown>) {
  const response = await jsonRequest(`${t.url()}/${id}`, t.f.member.cookie, {
    method: 'PATCH',
    body: { ...BODY, ...body },
  });
  expect(response.status).toBe(OK);
}

describe('심각도와 담당 파트 수정', () => {
  it.each(['owner', 'member', 'teammate'] as const)(
    '%s가 바꾸면 바꾼 사람과 이전 값, 바뀐 값이 기록에 남는다',
    async (who) => {
      const bug = await t.assigned('bug');
      const path = `/${bug.id}/triage`;
      const { cookie, id } = t.f[who];
      const severe = await t.ok(path, cookie, { severity: 'critical' });
      expect(severe).toMatchObject({ severity: 'critical', ownerPart: null });
      expect(lastActivity(severe)).toMatchObject({
        actor: { userId: id },
        body: '심각도를 바꿨습니다',
        detail: {
          type: 'triage',
          changes: [{ field: 'severity', before: 'major', after: 'critical' }],
        },
      });
      const parted = await t.ok(path, cookie, { ownerPart: 'backend' });
      expect(parted).toMatchObject({
        severity: 'critical',
        ownerPart: 'backend',
        status: bug.status,
      });
      expect(lastActivity(parted)).toMatchObject({
        body: '담당 파트를 바꿨습니다',
        detail: {
          type: 'triage',
          changes: [{ field: 'owner_part', before: null, after: 'backend' }],
        },
      });
    },
  );

  it('담당 파트는 비울 수 있고 심각도는 비울 수 없다', async () => {
    const bug = await t.assigned('bug', { ownerPart: 'infra' });
    const path = `/${bug.id}/triage`;
    const cleared = await t.ok(path, t.f.owner.cookie, { ownerPart: null });
    expect(cleared.ownerPart).toBeNull();
    for (const body of [{ severity: null }, {}, { severity: 'improvement' }]) {
      await t.rejects(BAD_REQUEST, path, t.f.owner.cookie, body);
    }
  });

  it('값이 그대로면 기록을 남기지 않는다', async () => {
    const bug = await t.assigned('bug', { ownerPart: 'infra' });
    const same = await t.ok(`/${bug.id}/triage`, t.f.owner.cookie, {
      severity: 'major',
      ownerPart: 'infra',
    });
    expect(same.activities).toHaveLength(bug.activities.length);
  });

  it('개선 제안은 담당 파트만 바꿀 수 있다', async () => {
    const bug = await t.assigned('improvement');
    const path = `/${bug.id}/triage`;
    await t.rejects(BAD_REQUEST, path, t.f.owner.cookie, { severity: 'major' });
    const saved = await t.ok(path, t.f.owner.cookie, { ownerPart: 'design' });
    expect(saved).toMatchObject({
      severity: 'improvement',
      ownerPart: 'design',
    });
  });

  it('작성 중, 완료, 보류, 장애 종류와 다른 팀은 거절한다', async () => {
    const { owner, member, teammate, otherWs, otherTeamMember } = t.f;
    const body = { ownerPart: 'backend' };
    const draft = await t.submit('bug', { intent: 'draft' });
    await t.rejects(NOT_FOUND, `/${draft.id}/triage`, member.cookie, body);

    const held = await t.assigned('bug');
    await t.ok(`/${held.id}/hold`, teammate.cookie, HOLD);
    await t.rejects(CONFLICT, `/${held.id}/triage`, owner.cookie, body);

    const done = await t.assigned('bug');
    await t.ok(`/${done.id}/start-fix`, owner.cookie, {});
    await t.ok(`/${done.id}/fix`, owner.cookie, {
      cause: '원인',
      action: '조치',
    });
    await t.ok(`/${done.id}/reverify`, member.cookie, {
      result: 'pass',
      environment: 'stg',
    });
    await t.rejects(CONFLICT, `/${done.id}/triage`, owner.cookie, body);

    const incident = await t.incident();
    await t.rejects(FORBIDDEN, `/${incident.id}/triage`, owner.cookie, body);

    const response = await jsonRequest(
      `${t.url(otherWs)}/${held.id}/triage`,
      otherTeamMember.cookie,
      { method: 'POST', body },
    );
    expect(response.status).toBe(NOT_FOUND);
  });
});

describe('담당 파트를 보내지 않는 저장', () => {
  it('초안을 고치거나 올려도 담당 파트가 남는다', async () => {
    const draft = await t.submit('bug', {
      intent: 'draft',
      ownerPart: 'backend',
    });
    await patchDraft(draft.id, { intent: 'draft' });
    expect((await t.detail(draft.id)).ownerPart).toBe('backend');
    await patchDraft(draft.id, { intent: 'submit' });
    expect(await t.detail(draft.id)).toMatchObject({
      status: 'awaiting_fix',
      ownerPart: 'backend',
    });
  });

  it('본문을 고쳐도 담당 파트와 보내지 않은 심각도가 남는다', async () => {
    const bug = await needsRepro();
    const { cookie } = t.f.member;
    await t.ok(`/${bug.id}/triage`, t.f.owner.cookie, {
      severity: 'critical',
      ownerPart: 'backend',
    });
    const saved = await t.ok(`/${bug.id}/supplement`, cookie, {
      kind: BODY.kind,
      title: BODY.title,
      featureArea: BODY.featureArea,
      reproSteps: '가입 뒤 뒤로가기',
    });
    expect(saved).toMatchObject({ severity: 'critical', ownerPart: 'backend' });
    expect(lastActivity(saved)?.detail).toEqual({
      type: 'supplement',
      changes: [
        { field: 'repro_steps', before: null, after: '가입 뒤 뒤로가기' },
      ],
    });
  });
});

describe('재현 정보 보완 판정', () => {
  it('심각도나 담당 파트만 고친 보고자는 다시 올릴 수 없다', async () => {
    const bug = await needsRepro();
    const { cookie } = t.f.member;
    const resubmit = `/${bug.id}/resubmit`;
    await t.ok(`/${bug.id}/triage`, cookie, { ownerPart: 'backend' });
    await t.rejects(BAD_REQUEST, resubmit, cookie);
    await t.ok(`/${bug.id}/supplement`, cookie, {
      ...BODY,
      severity: 'minor',
    });
    await t.rejects(BAD_REQUEST, resubmit, cookie);
    await t.ok(`/${bug.id}/supplement`, cookie, {
      ...BODY,
      severity: 'minor',
      reproSteps: '가입 뒤 뒤로가기',
    });
    expect((await t.ok(resubmit, cookie)).status).toBe('awaiting_fix');
  });
});
