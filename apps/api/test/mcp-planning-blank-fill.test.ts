import {
  prdBodyJson,
  prdSectionBody,
  readablePrdBody,
  selectPrdSections,
} from '@polaris/doc-model';
import {
  type DocumentProposalList,
  ErrorCode,
  type PlanningAgentEditResult,
  PlanningWritePolicy,
  type PrdSectionKey,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import {
  type PlanningTestSeed,
  seedPlanningFixture,
} from './support/mcp-planning-seed.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const OK = 200;
const LONG_LINE = '가'.repeat(150);
const { propose_edits, propose_creates, direct_all } = PlanningWritePolicy.enum;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let author: UserFixture;
let token: string;
let seed: PlanningTestSeed;

const call = <T>(name: string, args: Record<string, unknown>) =>
  callMcpTool<T>(auth, token, name, { projectKey: 'ATLAS', ...args });

const append = (sectionKey: PrdSectionKey, text: string) => ({
  op: 'update_section',
  sectionKey,
  mode: 'append',
  text,
});

async function editPrd(...ops: object[]): Promise<PlanningAgentEditResult> {
  const res = await call<PlanningAgentEditResult>('edit_prd', {
    intent: '절 쓰기',
    ops,
  });
  expect(res.isError, JSON.stringify(res.body)).toBe(false);
  return res.body;
}

async function setPolicy(policy: PlanningWritePolicy): Promise<void> {
  await testDb.db.tenant(team.id).project.update({
    where: { id: team.projectDirectId },
    data: { settings: { agentPlanningWritePolicy: policy } },
  });
}

/** 저장된 문서의 절 글. 빈 절이면 null */
async function sectionText(key: PrdSectionKey): Promise<string | null> {
  const { state } = await testDb.db
    .tenant(team.id)
    .documentContent.findUniqueOrThrow({
      where: { documentId: seed.prdDocId },
    });
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, state);
    const { id } = selectPrdSections(doc).find((item) => item.key === key)!;
    return readablePrdBody(prdBodyJson(prdSectionBody(doc, id)!));
  } finally {
    doc.destroy();
  }
}

const proposalsPath = () =>
  `/workspaces/${team.slug}/projects/ATLAS/documents/${seed.prdDocId}/proposals`;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'Blank Fill');
  author = await createMember(ctx, team, 'member');
  const pat = await createPat(auth, team, author.cookie, {
    name: 'Writer',
    scopes: ['read', 'write'],
  });
  token = pat.token;
  seed = await seedPlanningFixture(testDb, team, author);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('빈 곳을 채우는 쓰기는 추가로 다룬다 (#517)', () => {
  it('propose_edits: 빈 절은 바로 반영하고, 내용이 있는 절에 덧붙이는 것만 제안한다', async () => {
    await setPolicy(propose_edits);
    const filled = await editPrd(append('goals', '첫 목표'));
    expect(filled.applied?.opsCount).toBe(1);
    expect(filled.proposal).toBeNull();

    const mixed = await editPrd(
      append('overview', '개요'),
      append('goals', '둘째 목표'),
    );
    expect(mixed.applied?.opsCount).toBe(1);
    expect(mixed.proposal?.changes).toMatchObject([
      { opKind: 'edit', label: 'PRD 절에 내용 덧붙임', before: '첫 목표' },
    ]);
    expect(await sectionText('overview')).toBe('개요');
    expect(await sectionText('goals')).toBe('첫 목표');
  });

  it('propose_creates: 빈 절은 제안하고, 내용이 있는 절에 덧붙이면 바로 반영한다', async () => {
    await setPolicy(direct_all);
    await editPrd(append('metrics', '가입 전환율'));
    await setPolicy(propose_creates);
    const mixed = await editPrd(
      append('problem', '문제'),
      append('metrics', '재방문율'),
    );
    expect(mixed.applied?.opsCount).toBe(1);
    expect(mixed.proposal?.changes).toMatchObject([
      { opKind: 'create', label: 'PRD 절 작성', after: '문제' },
    ]);
    expect(await sectionText('metrics')).toBe('가입 전환율\n재방문율');
    expect(await sectionText('problem')).toBeNull();
  });

  it('처음 소제목만 있는 범위 절도 빈 절이고, 바로 반영된 추가를 에이전트가 되돌리면 다시 빈다', async () => {
    await setPolicy(propose_edits);
    const filled = await editPrd(append('scope', '로그인까지만'));
    expect(await sectionText('scope')).toContain('로그인까지만');

    const reverted = await call('revert_change', {
      changeId: filled.applied!.changeId!,
    });
    expect(reverted.isError, JSON.stringify(reverted.body)).toBe(false);
    expect(await sectionText('scope')).toBeNull();
  });

  it('바로 반영된 추가를 사람이 화면에서 되돌려도 다시 빈다', async () => {
    await setPolicy(propose_edits);
    const filled = await editPrd(append('release', '1월 출시'));
    const res = await restRequest(
      auth,
      `${proposalsPath()}/changes/${filled.applied!.changeId}/revert`,
      author.cookie,
      { method: 'POST' },
    );
    expect(res.status).toBe(OK);
    expect(await sectionText('release')).toBeNull();
  });

  it('생성만 제안에서는 빈 절을 채웠던 변경을 에이전트가 되돌리지 못한다', async () => {
    await setPolicy(propose_edits);
    const filled = await editPrd(append('glossary', '용어'));
    await setPolicy(propose_creates);
    const denied = await call<{ code: string }>('revert_change', {
      changeId: filled.applied!.changeId!,
    });
    expect(denied.body.code).toBe(ErrorCode.AgentPolicyDenied);
    expect(await sectionText('glossary')).toBe('용어');
  });
});

describe('제안의 전체 내용 (#517)', () => {
  it('웹 목록에만 전후 전체 내용을 싣고, 후는 수락한 뒤의 절과 같다', async () => {
    await setPolicy(direct_all);
    await editPrd(append('risks', `기존 첫 줄\n${LONG_LINE}`));
    await setPolicy(propose_edits);
    const { proposal } = await editPrd(
      append('risks', `덧붙인 줄\n${LONG_LINE}`),
    );
    const id = proposal!.id;
    expect(proposal!.changes[0]).not.toHaveProperty('detail');

    const listed = await call<DocumentProposalList>('list_proposals', {
      documentId: seed.prdDocId,
    });
    const viaMcp = listed.body.items.find((item) => item.id === id);
    expect(viaMcp?.changes[0]).not.toHaveProperty('detail');

    const web = await restRequest(auth, proposalsPath(), author.cookie);
    const { items } = (await web.json()) as DocumentProposalList;
    const detail = items.find((item) => item.id === id)?.changes[0]?.detail;
    expect(detail).toEqual({
      before: `기존 첫 줄\n${LONG_LINE}`,
      after: `기존 첫 줄\n${LONG_LINE}\n덧붙인 줄\n${LONG_LINE}`,
    });

    const accepted = await restRequest(
      auth,
      `${proposalsPath()}/${id}/accept`,
      author.cookie,
      { method: 'POST' },
    );
    expect(accepted.status).toBe(OK);
    expect(await sectionText('risks')).toBe(detail?.after);
  });
});
