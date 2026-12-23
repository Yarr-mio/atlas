import {
  ErrorCode,
  InboxKind,
  type PlanningDocument,
  type PlanningDocumentList,
  type PlanningKind,
  SseEntity,
} from '@polaris/schema';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { InboxMailSchedule } from '@/modules/inbox-mail/inbox-mail-schedule.service.ts';
import {
  ChangeNoticeFixture,
  LABELS,
} from './support/change-notice-fixture.ts';
import {
  callProject,
  createCommonDevDoc,
  problemOf,
} from './support/dev-doc-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import type { NoticeTeam } from './support/notice-planning-fixture.ts';
import {
  BAD_REQUEST,
  NO_CONTENT,
  NOT_FOUND,
  OK,
} from './support/qa-case-fixture.ts';
import type { SignedInUser } from './support/signed-in-user.ts';
import { SseReader } from './support/sse-reader.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const MIGRATION = new URL(
  '../prisma/migrations/20261223140000_document_owner/migration.sql',
  import.meta.url,
);
const BACKFILL = /UPDATE "document"[^;]+;/;
const IMPACT = { acknowledged: true, scheduleImpactNote: '이틀 더 걸림' };

let t: ChangeNoticeFixture;

beforeAll(async () => {
  t = await ChangeNoticeFixture.start();
  t.f.auth.app.get(InboxMailSchedule).onApplicationShutdown();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await t.stop();
});

async function documents({ key }: NoticeTeam): Promise<PlanningDocument[]> {
  const res = await callProject(
    t.f,
    `${key}/planning-documents`,
    t.f.member.cookie,
  );
  expect(res.status).toBe(OK);
  return ((await res.json()) as PlanningDocumentList).items;
}

async function ownerId(
  team: NoticeTeam,
  kind: PlanningKind = 'prd',
): Promise<string | null> {
  const found = (await documents(team)).find((item) => item.kind === kind);
  return found?.owner?.id ?? null;
}

function callChange(
  { key, prd }: NoticeTeam,
  userId: string,
  init: { by?: SignedInUser; documentId?: string; team?: string } = {},
): Promise<Response> {
  const { by = t.f.member, documentId = prd.documentId, team } = init;
  return callProject(
    t.f,
    `${key}/planning-documents/${documentId}/owner`,
    by.cookie,
    {
      method: 'PUT',
      body: { userId },
      ...(team === undefined ? {} : { team }),
    },
  );
}

async function change(team: NoticeTeam, user: SignedInUser): Promise<void> {
  expect((await callChange(team, user.id)).status).toBe(NO_CONTENT);
}

async function leaveTeam(user: SignedInUser): Promise<void> {
  const res = await jsonRequest(
    `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/members/${user.id}`,
    t.f.owner.cookie,
    { method: 'DELETE' },
  );
  expect(res.status).toBe(NO_CONTENT);
}

/** B가 v1.0.0 태그 알림에 일정 영향으로 답한다. 태그는 by가 단다 */
async function impactAfterTag(
  team: NoticeTeam,
  by: SignedInUser,
  beforeReply: () => Promise<void> = () => Promise.resolve(),
): Promise<void> {
  await t.assign(team, team.fr, team.b);
  await t.tag(team, { label: LABELS.first, by });
  const item = await t.onlyPlanChange(team, team.b);
  await beforeReply();
  expect((await t.respond(team.b, item.id, IMPACT)).status).toBe(NO_CONTENT);
}

const impacts = async (team: NoticeTeam, by: SignedInUser) =>
  (await t.planChanges(team, by)).filter(
    ({ kind }) => kind === InboxKind.enum.schedule_impact,
  );

describe('기획 담당 (CD-1 · CD-2)', () => {
  it('프로젝트를 만들면 만든 사람이 다섯 문서의 담당이고, 팀원 누구나 문서마다 바꾼다', async () => {
    const team = await t.team('OA');
    const before = await documents(team);
    expect(before.map(({ owner }) => owner?.id)).toEqual(
      before.map(() => team.a.id),
    );
    await change(team, team.b);
    expect(await ownerId(team)).toBe(team.b.id);
    expect(await ownerId(team, 'policy')).toBe(team.a.id);
    const { createdBy } = await t.tenant.document.findUniqueOrThrow({
      where: { id: team.prd.documentId },
      select: { createdBy: true },
    });
    expect(createdBy).toBe(team.a.id);
  });

  it('팀원이 아니면 400, 다른 팀 · 다른 프로젝트 · 개발 문서는 404이고 담당은 그대로다', async () => {
    const team = await t.team('OB');
    const other = await t.team('OC');
    const { otherTeamMember, otherWs } = t.f;
    const refused = await problemOf(
      await callChange(team, otherTeamMember.id),
      BAD_REQUEST,
    );
    expect(refused.code).toBe(ErrorCode.PlanningOwnerNotMember);

    const devDoc = await createCommonDevDoc(t.f, team.key, '용어집');
    const { id: devDocumentId } = await t.tenant.document.findFirstOrThrow({
      where: { devDocId: devDoc.id },
      select: { id: true },
    });
    const missing = await Promise.all([
      callChange(team, team.b.id, { by: otherTeamMember }),
      callChange(team, otherTeamMember.id, {
        by: otherTeamMember,
        team: otherWs,
      }),
      callChange(team, team.b.id, { documentId: other.prd.documentId }),
      callChange(team, team.b.id, { documentId: devDocumentId }),
    ]);
    expect(missing.map(({ status }) => status)).toEqual(
      missing.map(() => NOT_FOUND),
    );
    expect(await ownerId(team)).toBe(team.a.id);
    expect(await ownerId(other)).toBe(team.a.id);
  });

  it('바꾸면 다른 팀원에게 project SSE가 간다', async () => {
    const team = await t.team('OD');
    const events = new SseReader(
      await jsonRequest(
        `${t.f.auth.baseUrl}/workspaces/${t.f.ws}/events`,
        team.c.cookie,
      ),
    );
    try {
      await change(team, team.b);
      await events.until(
        ({ entity, projectId }) =>
          entity === SseEntity.enum.project &&
          projectId === team.prd.target.projectId,
      );
    } finally {
      await events.cancel();
    }
  });
});

describe('알림 받는 사람 (CD-24 · CD-35)', () => {
  it('일정 영향은 바꾼 담당에게만 가고, 이미 보낸 알림은 옮기지 않는다', async () => {
    const team = await t.team('OE');
    await change(team, team.c);
    await impactAfterTag(team, team.a);
    expect(await impacts(team, team.c)).toHaveLength(1);
    expect(await impacts(team, team.a)).toEqual([]);
    expect(await t.mailsTo(team.c)).toHaveLength(1);

    await change(team, team.d);
    expect(await impacts(team, team.c)).toHaveLength(1);
    expect(await impacts(team, team.d)).toEqual([]);
  });

  it('승인 · 승인 취소는 태그한 사람과 바꾼 담당에게만 간다', async () => {
    const team = await t.team('OF');
    await change(team, team.d);
    const added = await callProject(
      t.f,
      `${team.key}/planning-approvers/${team.c.id}`,
      team.a.cookie,
      { method: 'PUT' },
    );
    expect(added.status).toBe(NO_CONTENT);
    await t.tag(team, { label: LABELS.first, by: team.b });
    const versionId = await t.versionId(team, LABELS.first);
    const approvedOf = async (user: SignedInUser) =>
      (await t.inbox(user)).filter(
        ({ target }) =>
          'projectKey' in target && target.projectKey === team.key,
      ).length;
    const counts = () => Promise.all([team.a, team.b, team.d].map(approvedOf));

    await t.approval(team, versionId, 'approve', {});
    expect(await counts()).toEqual([0, 1, 1]);
    await t.approval(team, versionId, 'revoke-approval', {
      reason: '범위 변경',
    });
    expect(await counts()).toEqual([0, 2, 2]);
  });
});

describe('담당이 팀에서 빠졌을 때', () => {
  it('담당이 비고 문서는 남으며, 그동안 일정 영향은 태그한 사람이 받는다', async () => {
    const team = await t.team('OG');
    await change(team, team.d);
    await impactAfterTag(team, team.c, () => leaveTeam(team.d));
    expect(await documents(team)).toMatchObject([
      { kind: 'prd', owner: null },
      { kind: 'ia', owner: { id: team.a.id } },
      { kind: 'policy' },
      { kind: 'flow' },
      { kind: 'screens' },
    ]);
    expect(await impacts(team, team.c)).toHaveLength(1);
    expect(await impacts(team, team.a)).toEqual([]);
    await change(team, team.b);
    expect(await ownerId(team)).toBe(team.b.id);
  });

  it('태그한 사람도 팀에서 빠졌으면 아무에게도 가지 않고 응답은 남는다', async () => {
    const team = await t.team('OH');
    await change(team, team.d);
    await impactAfterTag(team, team.d, () => leaveTeam(team.d));
    expect(await impacts(team, team.a)).toEqual([]);
    const versionId = await t.versionId(team, LABELS.first);
    expect(await t.notices(team, versionId)).toMatchObject([
      { scheduleImpactNote: IMPACT.scheduleImpactNote },
    ]);
  });
});

it('마이그레이션은 이미 있는 기획 문서의 담당을 만든 사람으로 채우고, 빠진 사람 · 개발 문서는 비운다', async () => {
  const team = await t.team('OI');
  const gone = await t.person();
  await createCommonDevDoc(t.f, team.key, '용어집');
  await t.tenant.document.updateMany({
    where: { project: { key: team.key } },
    data: { ownerId: null },
  });
  await t.tenant.document.updateMany({
    where: { project: { key: team.key }, type: 'policy' },
    data: { createdBy: gone.id },
  });
  await leaveTeam(gone);

  const statement = BACKFILL.exec(await readFile(MIGRATION, 'utf8'))?.[0];
  expect(statement).toBeDefined();
  // eslint-disable-next-line no-restricted-syntax -- 적용된 마이그레이션의 백필 문장을 그대로 다시 돌려 확인한다
  await t.f.testDb.prisma.$executeRawUnsafe(statement ?? '');

  expect(await ownerId(team)).toBe(team.a.id);
  expect(await ownerId(team, 'policy')).toBeNull();
  expect(
    await t.tenant.document.count({
      where: { type: 'dev_doc', ownerId: { not: null } },
    }),
  ).toBe(0);
});
