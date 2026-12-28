import type { AuditList } from '@polaris/schema';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AuditService } from '@/modules/workspace/audit.service.ts';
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
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const AGENT_WRITE = 'agent.write';
const AGENT_NAME = '노트북 에이전트';
const SECRET_TITLE = '아직 공개하지 않은 제목';
const SECRET_BODY = '아직 공개하지 않은 본문';
const FORBIDDEN = 403;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let owner: UserFixture;
let member: UserFixture;
let grantId: string;
let token: string;

const call = <T = unknown>(name: string, args: Record<string, unknown> = {}) =>
  callMcpTool<T>(auth, token, name, { projectKey: 'ATLAS', ...args });

const records = () =>
  testDb.db.tenant(team.id).auditLog.findMany({
    where: { action: AGENT_WRITE },
    orderBy: { createdAt: 'asc' },
  });

async function createIssue(): Promise<{ number: number; version: number }> {
  const res = await call<{ number: number; version: number }>('create_issue', {
    title: SECRET_TITLE,
    bodyMd: SECRET_BODY,
  });
  expect(res.isError, JSON.stringify(res.body)).toBe(false);
  return res.body;
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'Write Audit');
  [owner, member] = await Promise.all([
    createMember(ctx, team, 'owner'),
    createMember(ctx, team, 'member'),
  ]);
  const created = await createPat(auth, team, member.cookie, {
    name: AGENT_NAME,
    scopes: ['read', 'write', 'comment', 'issue:write'],
  });
  grantId = created.grant.id;
  token = created.token;
}, CONTAINER_TIMEOUT_MS);

beforeEach(async () => {
  await testDb.db
    .tenant(team.id)
    .auditLog.deleteMany({ where: { action: AGENT_WRITE } });
});

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('MCP 쓰기 감사 로그', () => {
  it('이슈 · 댓글 · 문서 쓰기마다 누가 어떤 에이전트로 어디에 썼는지 남긴다', async () => {
    const { number, version } = await createIssue();
    await call('update_issue', { number, version, title: '고친 제목' });
    await call('create_comment', {
      targetType: 'issue',
      issueNumber: number,
      body: SECRET_BODY,
    });
    await call('upsert_endpoint', { method: 'get', path: '/api/audit' });

    const rows = await records();
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      expect(row).toMatchObject({
        actorUserId: member.id,
        viaClient: AGENT_NAME,
        targetType: 'mcp_tool',
      });
      expect(row.metadata).toMatchObject({ grantId, projectKey: 'ATLAS' });
    }
    expect(rows.map((row) => row.metadata)).toEqual([
      expect.objectContaining({ tool: 'create_issue', number }),
      expect.objectContaining({ tool: 'update_issue', number }),
      expect.objectContaining({ tool: 'create_comment', issueNumber: number }),
      expect.objectContaining({ tool: 'upsert_endpoint' }),
    ]);
  });

  it('제목 · 본문 같은 내용은 남기지 않는다', async () => {
    await createIssue();
    const saved = JSON.stringify(await records());
    expect(saved).not.toContain(SECRET_TITLE);
    expect(saved).not.toContain(SECRET_BODY);
  });

  it('읽기와 거절된 쓰기는 남기지 않는다', async () => {
    const { number, version } = await createIssue();
    await call('list_issues');
    const conflict = await call('update_issue', {
      number,
      version: version + 1,
      title: '버전이 다른 수정',
    });
    expect(conflict.isError).toBe(true);
    expect(await records()).toHaveLength(1);
  });

  it('owner는 감사 로그 화면에서 에이전트 이름 · 도구 · 프로젝트로 읽고, member는 읽지 못한다', async () => {
    await createIssue();
    const path = `/workspaces/${team.slug}/audit-logs?action=${AGENT_WRITE}`;
    const res = await restRequest(auth, path, owner.cookie);
    const { items } = (await res.json()) as AuditList;
    expect(items).toEqual([
      expect.objectContaining({
        actorName: '테스터',
        action: AGENT_WRITE,
        targetLabel: `${AGENT_NAME} · create_issue · ATLAS`,
      }),
    ]);
    expect((await restRequest(auth, path, member.cookie)).status).toBe(
      FORBIDDEN,
    );
  });

  it('기록에 실패해도 이미 반영된 쓰기는 성공으로 답한다', async () => {
    const spy = vi
      .spyOn(auth.app.get(AuditService), 'recordAgentWrite')
      .mockRejectedValueOnce(new Error('audit down'));
    await createIssue();
    expect(spy).toHaveBeenCalledOnce();
    expect(await records()).toHaveLength(0);
    spy.mockRestore();
  });
});
