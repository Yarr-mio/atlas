import { ErrorCode, PlanningWritePolicy } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
const { propose_all, propose_edits, propose_creates, direct_all } =
  PlanningWritePolicy.enum;

interface EditResult {
  applied: { changeId: string; createdIds: string[] };
}
interface Failure {
  code: string;
}

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let author: UserFixture;
let authorGrantId: string;
let authorToken: string;
let teammateToken: string;
let qaToken: string;
let seed: PlanningTestSeed;

const call = <T>(token: string, name: string, args: Record<string, unknown>) =>
  callMcpTool<T>(auth, token, name, { projectKey: 'ATLAS', ...args });

const revert = <T>(token: string, changeId: string) =>
  call<T>(token, 'revert_change', { changeId });

const linkIaToPrd = <T>(token: string) =>
  call<T>(token, 'link_items', {
    sourceDocumentId: seed.iaDocId,
    sourceItemId: seed.iaRootId,
    targetDocumentId: seed.prdDocId,
    targetItemId: seed.prdRowId,
  });

async function setPolicy(policy: PlanningWritePolicy): Promise<void> {
  await testDb.db.tenant(team.id).project.update({
    where: { id: team.projectDirectId },
    data: { settings: { agentPlanningWritePolicy: policy } },
  });
}

async function contentHash(documentId: string): Promise<string | null> {
  const row = await testDb.db
    .tenant(team.id)
    .documentContent.findUniqueOrThrow({
      where: { documentId },
      select: { contentHash: true },
    });
  return row.contentHash;
}

async function editPrd(
  token: string,
  op: Record<string, unknown>,
): Promise<string> {
  const res = await call<EditResult>(token, 'edit_prd', {
    intent: '정책 테스트',
    ops: [op],
  });
  expect(res.isError, JSON.stringify(res.body)).toBe(false);
  return res.body.applied.changeId;
}

const addRow = (token: string, title: string) =>
  editPrd(token, { op: 'add_row', table: 'functional', cells: { title } });

const renameRow = (token: string, title: string) =>
  editPrd(token, {
    op: 'update_row',
    rowId: seed.prdRowId,
    cells: { title },
  });

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'Write Policy');
  author = await createMember(ctx, team, 'member');
  const teammate = await createMember(ctx, team, 'member');
  const [own, other, qa] = await Promise.all([
    createPat(auth, team, author.cookie, {
      name: 'Author Agent',
      scopes: ['read', 'write'],
    }),
    createPat(auth, team, teammate.cookie, {
      name: 'Teammate Agent',
      scopes: ['read', 'write'],
    }),
    createPat(auth, team, author.cookie, {
      name: 'QA Agent',
      scopes: ['read', 'qa:write'],
    }),
  ]);
  authorToken = own.token;
  authorGrantId = own.grant.id;
  teammateToken = other.token;
  qaToken = qa.token;
  seed = await seedPlanningFixture(testDb, team, author);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('link_items는 프로젝트의 기획 문서 쓰기 정책을 따른다', () => {
  it.each([propose_all, propose_creates])(
    '%s: 추가를 제안으로만 받는 프로젝트에서는 링크를 바로 넣지 않는다',
    async (policy) => {
      await setPolicy(policy);
      const before = await contentHash(seed.iaDocId);
      const res = await linkIaToPrd<Failure>(authorToken);
      expect(res.isError).toBe(true);
      expect(res.body.code).toBe(ErrorCode.AgentPolicyDenied);
      expect(await contentHash(seed.iaDocId)).toBe(before);
    },
  );

  it('propose_edits: 추가는 바로 반영되므로 링크도 된다(qa:write 토큰 포함)', async () => {
    await setPolicy(propose_edits);
    const res = await linkIaToPrd<{ created: boolean }>(qaToken);
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
    expect(res.body.created).toBe(true);
  });
});

describe('revert_change는 프로젝트의 기획 문서 쓰기 정책을 따른다', () => {
  it('propose_all: 에이전트는 자기 변경도 바로 되돌리지 못하고, 사람은 화면에서 되돌린다', async () => {
    await setPolicy(direct_all);
    const changeId = await addRow(authorToken, '모두 제안 전에 넣은 행');
    await setPolicy(propose_all);
    const before = await contentHash(seed.prdDocId);

    const denied = await revert<Failure>(authorToken, changeId);
    expect(denied.isError).toBe(true);
    expect(denied.body.code).toBe(ErrorCode.AgentPolicyDenied);
    expect(await contentHash(seed.prdDocId)).toBe(before);

    const human = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/documents/${seed.prdDocId}/proposals/changes/${changeId}/revert`,
      author.cookie,
      { method: 'POST' },
    );
    expect(human.status).toBe(OK);
  });

  it('propose_edits: 자기가 추가한 것만 되돌리고, 수정이나 남의 추가는 되돌리지 못한다', async () => {
    await setPolicy(direct_all);
    const edited = await renameRow(authorToken, '바로 고친 이름');
    await setPolicy(propose_edits);
    const added = await addRow(authorToken, '바로 추가한 행');
    const before = await contentHash(seed.prdDocId);

    const edit = await revert<Failure>(authorToken, edited);
    expect(edit.body.code).toBe(ErrorCode.AgentPolicyDenied);
    const others = await revert<Failure>(teammateToken, added);
    expect(others.body.code).toBe(ErrorCode.AgentPolicyDenied);
    expect(await contentHash(seed.prdDocId)).toBe(before);

    const own = await revert(authorToken, added);
    expect(own.isError, JSON.stringify(own.body)).toBe(false);
  });

  it('propose_creates: 추가를 되돌리지 못하고, 자기가 고친 것은 되돌린다', async () => {
    await setPolicy(direct_all);
    const added = await addRow(authorToken, '생성만 제안 전에 넣은 행');
    await setPolicy(propose_creates);
    const edited = await renameRow(authorToken, '생성만 제안에서 고친 이름');

    const add = await revert<Failure>(authorToken, added);
    expect(add.body.code).toBe(ErrorCode.AgentPolicyDenied);
    const edit = await revert(authorToken, edited);
    expect(edit.isError, JSON.stringify(edit.body)).toBe(false);
  });

  it('direct_all: 팀원의 변경도 되돌리고, 누가 어떤 에이전트로 되돌렸는지 이력에 남는다', async () => {
    await setPolicy(direct_all);
    const added = await addRow(teammateToken, '팀원이 추가한 행');
    const res = await revert<{ newChangeId: string | null }>(
      authorToken,
      added,
    );
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
    expect(res.body.newChangeId).not.toBeNull();

    const actors = await testDb.db
      .tenant(team.id)
      .documentChangeActor.findMany({
        where: { changeId: res.body.newChangeId! },
        select: { userId: true, viaGrantId: true, viaClientName: true },
      });
    expect(actors).toEqual([
      {
        userId: author.id,
        viaGrantId: authorGrantId,
        viaClientName: 'Author Agent',
      },
    ]);
  });
});
