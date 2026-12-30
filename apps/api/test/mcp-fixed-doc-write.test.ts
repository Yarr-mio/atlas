import { DevDocKind, type FixedDevDocKind } from '@polaris/schema';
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
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const KINDS = DevDocKind.enum;
const project = { projectKey: 'ATLAS' };

interface Written {
  code: string;
  message: string;
  changeId: string;
  rev: string | null;
  items: { op: string; id: string | null }[];
}
interface Reading {
  content: string;
  rev: string;
}

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let token: string;
let writeOnlyToken: string;

const write = (
  tool: string,
  ops: object[],
  { baseRev, as = token }: { baseRev?: string; as?: string } = {},
) => callMcpTool<Written>(auth, as, tool, { ...project, ops, baseRev });

async function docIdOf(kind: FixedDevDocKind): Promise<string> {
  const res = await restRequest(
    auth,
    `/workspaces/${team.slug}/projects/ATLAS/dev-docs/tree`,
    member.cookie,
  );
  const tree = (await res.json()) as { common: { id: string; kind: string }[] };
  return tree.common.find((doc) => doc.kind === kind)!.id;
}

async function read(kind: FixedDevDocKind): Promise<Reading> {
  const devDocId = await docIdOf(kind);
  const args = { ...project, devDocId };
  return (await callMcpTool<Reading>(auth, token, 'read_dev_doc', args)).body;
}

const revert = (changeId: string) =>
  callMcpTool<Written>(auth, token, 'revert_change', { ...project, changeId });

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-11 Team');
  member = await createMember(ctx, team, 'member');
  const pat = (name: string, scopes: string[]) =>
    createPat(auth, team, member.cookie, { name, scopes });
  const [full, writeOnly] = await Promise.all([
    pat('W14-11 Writer', ['read', 'write']),
    pat('Write only', ['write']),
  ]);
  token = full.token;
  writeOnlyToken = writeOnly.token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-11 ERD · 아키텍처 · 환경 문서 쓰기', () => {
  it('ERD를 만들고 고친 뒤, 마지막 변경만 MCP로 되돌린다', async () => {
    const created = await write('edit_erd', [
      {
        op: 'add_table',
        name: 'users',
        columns: [{ name: 'id', dataType: 'uuid', pk: true }],
      },
      {
        op: 'add_table',
        name: 'orders',
        columns: [{ name: 'user_id', dataType: 'uuid' }],
      },
      {
        op: 'add_relation',
        foreignKey: { table: 'orders', column: 'user_id' },
        references: { table: 'users', column: 'id' },
      },
    ]);
    expect(created.isError, JSON.stringify(created.body)).toBe(false);
    expect(created.body.items).toHaveLength(3);
    expect(created.body.rev).toBeNull();
    const before = await read(KINDS.erd);
    expect(before.content).toMatch(/user_id: uuid · → users\.id|→ .*id/);

    const removed = await write(
      'edit_erd',
      [{ op: 'delete_table', table: 'orders' }],
      { baseRev: before.rev },
    );
    expect(removed.isError, JSON.stringify(removed.body)).toBe(false);
    const after = await read(KINDS.erd);
    expect(after.content).not.toContain('orders');
    expect(removed.body.rev).toBe(after.rev);

    expect((await revert(removed.body.changeId)).isError).toBe(false);
    expect((await read(KINDS.erd)).content).toBe(before.content);
  });

  it('연산 하나라도 거절되면 문서가 그대로다', async () => {
    const before = await read(KINDS.erd);
    const failed = await write('edit_erd', [
      { op: 'add_table', name: 'half_done' },
      { op: 'delete_table', table: 'nope' },
    ]);

    expect(failed.isError).toBe(true);
    expect(failed.body.code).toBe('document.validation_failed');
    expect(failed.body.message).toContain('ops[1] delete_table');
    expect(await read(KINDS.erd)).toMatchObject({
      rev: before.rev,
      content: before.content,
    });
  });

  it('읽은 뒤 바뀐 문서를 baseRev로 고치면 충돌로 거절한다', async () => {
    const { rev } = await read(KINDS.erd);
    await write('edit_erd', [{ op: 'add_table', name: 'newer' }]);

    const stale = await write(
      'edit_erd',
      [{ op: 'add_table', name: 'stale' }],
      { baseRev: rev },
    );
    const latest = await read(KINDS.erd);
    expect(stale.body.code).toBe('document.rev_conflict');
    expect(latest.content).not.toContain('stale');
    // 지금 rev를 알려 주면 다시 읽지 않고 그대로 보내 읽지 않은 변경을 덮는다(#457)
    expect(JSON.stringify(stale.body)).not.toContain(latest.rev);
  });

  it('아키텍처의 노드와 설명 글을 고치고 웹 이력에서 되돌린다', async () => {
    const written = await write('edit_architecture', [
      { op: 'add_node', name: 'api', description: 'NestJS' },
      { op: 'add_node', name: 'db', kind: 'database' },
      { op: 'add_arrow', from: 'api', to: 'db', label: 'SQL' },
      { op: 'append_section', sectionTitle: '이유', content: '한 프로세스' },
    ]);
    expect(written.isError, JSON.stringify(written.body)).toBe(false);
    const { content } = await read(KINDS.architecture);
    expect(content).toContain('→ db · SQL');
    expect(content).toContain('한 프로세스');

    const devDocId = await docIdOf(KINDS.architecture);
    const res = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/dev-docs/${devDocId}/history/${written.body.changeId}/revert`,
      member.cookie,
      { method: 'POST' },
    );
    expect(res.ok).toBe(true);
    expect((await read(KINDS.architecture)).content).not.toContain('api');
  });

  it('환경 변수를 적되 비밀 값은 저장하지 않는다', async () => {
    const written = await write('edit_environment', [
      { op: 'add_environment', name: 'prod', url: 'https://atlas.example.com' },
      { op: 'add_env_var', name: 'PORT', example: '3000' },
      { op: 'add_env_var', name: 'DB_PASSWORD', secret: true },
    ]);
    expect(written.isError, JSON.stringify(written.body)).toBe(false);

    const password = 'hunter42';
    const leaked = await write('edit_environment', [
      {
        op: 'append_section',
        sectionTitle: '접속',
        content: `postgres://atlas:${password}@db.internal:5432/atlas`,
      },
    ]);
    expect(leaked.isError).toBe(true);
    expect(JSON.stringify(leaked.body)).not.toContain(password);
    const { content } = await read(KINDS.environment);
    expect(content).toContain('DB_PASSWORD');
    expect(content).not.toContain(password);
  });

  it('read가 없는 토큰의 응답에는 문서 내용이 없고, 이력에는 토큰 이름이 남는다', async () => {
    const written = await write(
      'edit_environment',
      [{ op: 'update_env_var', envVar: 'PORT', description: '서버 포트' }],
      { as: writeOnlyToken },
    );
    expect(written.isError, JSON.stringify(written.body)).toBe(false);
    expect(Object.keys(written.body).sort()).toEqual([
      'changeId',
      'documentId',
      'items',
      'rev',
    ]);

    const devDocId = await docIdOf(KINDS.environment);
    const res = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/dev-docs/${devDocId}/history`,
      member.cookie,
    );
    expect(JSON.stringify(await res.json())).toContain('Write only');
  });
});
