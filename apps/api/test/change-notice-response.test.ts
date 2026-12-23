import { ErrorCode, InboxTargetType, SseEntity } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';
import {
  ChangeNoticeFixture,
  LABELS,
} from './support/change-notice-fixture.ts';
import { callProject, problemOf } from './support/dev-doc-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  NO_CONTENT,
  NOT_FOUND,
} from './support/qa-case-fixture.ts';
import { SseReader } from './support/sse-reader.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONFLICT = 409;
const ACKNOWLEDGED = { acknowledged: true };
const REASON = '출시 범위 축소';
const NOTE = '이틀 더 걸림';

let t: ChangeNoticeFixture;

beforeAll(async () => {
  t = await ChangeNoticeFixture.start();
  t.f.auth.app.get(InboxMailSchedule).onApplicationShutdown();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

/** B가 v1.0.0 태그 알림 1건을 받은 팀 */
async function notified(prefix: string) {
  const team = await t.team(prefix);
  await t.assign(team, team.fr, team.b);
  await t.tag(team, { label: LABELS.first });
  const item = await t.onlyPlanChange(team, team.b);
  return { team, item };
}

describe('알림에 답하기 (CD-23 · CD-24)', () => {
  it('열기로는 해결되지 않고 확인함을 눌러야 해결되며 확인 n/m이 바뀐다(AC-CD-05)', async () => {
    const { team, item } = await notified('RE');
    const opened = await problemOf(await t.resolve(team.b, item.id), CONFLICT);
    expect(opened.code).toBe(ErrorCode.InboxResolveByResponse);
    const { versionId } = item.target;
    expect((await t.versions(team))[0]?.notices).toEqual([
      { event: 'tag', acknowledged: 0, total: 1 },
    ]);

    const res = await t.respond(team.b, item.id, {
      ...ACKNOWLEDGED,
      applied: true,
    });
    expect(res.status).toBe(NO_CONTENT);
    expect(await t.planChanges(team, team.b)).toEqual([]);
    const [resolved] = await t.planChanges(team, team.b, 'resolved');
    expect(resolved?.target.response).toMatchObject({
      acknowledgedAt: expect.any(String) as string,
      appliedAt: expect.any(String) as string,
      scheduleImpactNote: null,
    });
    expect((await t.versions(team))[0]?.notices).toEqual([
      { event: 'tag', acknowledged: 1, total: 1 },
    ]);
    expect(await t.notices(team, versionId)).toMatchObject([
      {
        person: { id: team.b.id },
        event: 'tag',
        items: [{ itemKey: team.fr, label: '공고 저장', kind: 'requirement' }],
        scheduleImpactNote: null,
      },
    ]);
    expect(await t.planChanges(team, team.a)).toEqual([]);
  });

  it('일정 영향은 메모와 함께 기획 담당의 받은함과 메일로 가고, 열면 해결된다', async () => {
    const { team, item } = await notified('RF');
    const body = { ...ACKNOWLEDGED, scheduleImpactNote: NOTE };
    const mailed = (await t.mailsTo(team.a)).length;
    expect((await t.respond(team.b, item.id, body)).status).toBe(NO_CONTENT);
    const impact = await t.onlyPlanChange(team, team.a);
    expect(impact).toMatchObject({
      kind: 'schedule_impact',
      actor: { id: team.b.id },
      target: {
        label: LABELS.first,
        items: [{ itemKey: team.fr }],
        response: { scheduleImpactNote: NOTE },
      },
    });
    const mails = await t.mailsTo(team.a);
    expect(mails).toHaveLength(mailed + 1);
    expect(mails.at(-1)?.subject).toContain('일정 영향 있음');
    expect(mails.at(-1)?.text).toContain(NOTE);

    expect((await t.resolve(team.a, impact.id)).status).toBeLessThan(
      BAD_REQUEST,
    );
    await t.respond(team.b, item.id, body);
    expect(await t.planChanges(team, team.a)).toEqual([]);

    await t.respond(team.b, item.id, {
      ...ACKNOWLEDGED,
      scheduleImpactNote: '사흘 더 걸림',
    });
    expect(
      (await t.onlyPlanChange(team, team.a)).target.response,
    ).toMatchObject({ scheduleImpactNote: '사흘 더 걸림' });
    expect(await t.mailsTo(team.a)).toHaveLength(mailed + 2);
  });

  it('응답한 사람이 기획 담당이면 일정 영향을 따로 보내지 않는다', async () => {
    const team = await t.team('RG');
    await t.assign(team, team.fr, team.a);
    await t.tag(team, { label: LABELS.first, by: team.b });
    const item = await t.onlyPlanChange(team, team.a);
    await t.respond(team.a, item.id, {
      ...ACKNOWLEDGED,
      scheduleImpactNote: NOTE,
    });
    expect(await t.planChanges(team, team.a)).toEqual([]);
    expect((await t.notices(team, item.target.versionId))[0]).toMatchObject({
      scheduleImpactNote: NOTE,
    });
  });

  it('남의 항목 · 다른 종류의 항목 · 다른 팀은 404고 아무것도 바뀌지 않는다', async () => {
    const { team, item } = await notified('RH');
    for (const other of [team.a, team.c]) {
      expect((await t.respond(other, item.id, ACKNOWLEDGED)).status).toBe(
        NOT_FOUND,
      );
    }
    const outsider = t.f.otherTeamMember;
    expect((await t.respond(outsider, item.id, ACKNOWLEDGED)).status).toBe(
      NOT_FOUND,
    );
    expect(
      (await t.callNotices(team, item.target.versionId, outsider)).status,
    ).toBe(NOT_FOUND);

    await t.respond(team.b, item.id, {
      ...ACKNOWLEDGED,
      scheduleImpactNote: NOTE,
    });
    const impact = await t.onlyPlanChange(team, team.a);
    expect((await t.respond(team.a, impact.id, ACKNOWLEDGED)).status).toBe(
      NOT_FOUND,
    );
    expect(await t.onlyPlanChange(team, team.a)).toMatchObject({
      id: impact.id,
      resolvedAt: null,
    });
  });

  it('확인함 없이, 빈 메모로는 답할 수 없다', async () => {
    const { team, item } = await notified('RI');
    for (const body of [
      {},
      { acknowledged: false },
      { applied: true },
      { ...ACKNOWLEDGED, scheduleImpactNote: '  ' },
    ]) {
      expect((await t.respond(team.b, item.id, body)).status).toBe(BAD_REQUEST);
    }
    expect((await t.onlyPlanChange(team, team.b)).resolvedAt).toBeNull();
  });

  it('응답하면 기획 담당 화면에 받은함 · 버전 SSE가 간다', async () => {
    const { team, item } = await notified('RJ');
    const stream = new SseReader(
      await jsonRequest(
        `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/events`,
        team.a.cookie,
      ),
    );
    try {
      await t.respond(team.b, item.id, {
        ...ACKNOWLEDGED,
        scheduleImpactNote: NOTE,
      });
      const { found } = await stream.until(
        ({ entity }) => entity === SseEntity.enum.document_version,
      );
      expect(found.id).toBe(item.target.versionId);
      await stream.until(({ entity }) => entity === SseEntity.enum.inbox_item);
    } finally {
      await stream.cancel();
    }
  });
});

describe('승인 알림의 기획 담당과 취소 이유 (CD-33 · CD-35)', () => {
  it('승인 · 취소는 태그한 사람과 기획 담당에게 가고 취소 이유가 보인다', async () => {
    const team = await t.team('RK');
    await t.tag(team, { label: LABELS.first, by: team.b });
    const versionId = await t.versionId(team, LABELS.first);
    const approver = await callProject(
      t.f,
      `${team.key}/planning-approvers/${team.c.id}`,
      team.a.cookie,
      { method: 'PUT' },
    );
    expect(approver.status).toBe(NO_CONTENT);
    expect((await t.approval(team, versionId, 'approve', {})).status).toBe(
      NO_CONTENT,
    );
    expect(
      (await t.approval(team, versionId, 'revoke-approval', { reason: REASON }))
        .status,
    ).toBeLessThan(BAD_REQUEST);
    for (const person of [team.a, team.b]) {
      const items = (await t.inbox(person)).filter(
        ({ target }) =>
          target.type === InboxTargetType.Version &&
          target.projectKey === team.key,
      );
      expect(items.map(({ kind, target }) => ({ kind, target }))).toMatchObject(
        [
          {
            kind: 'version_approval_revoked',
            target: { label: LABELS.first, revokeReason: REASON },
          },
          { kind: 'version_approved', target: { label: LABELS.first } },
        ],
      );
      expect(items[1]?.target).not.toHaveProperty('revokeReason');
    }
  });
});
