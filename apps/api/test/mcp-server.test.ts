import {
  type AgentGrantList,
  AgentScope,
  AuditAction,
  type McpContextOutput,
  MCP_PATH,
  OAUTH_PROTECTED_RESOURCE_PATH,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sha256Hex } from '@/common/crypto/token.ts';
import { APP_ORIGIN, type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  mcpCall,
  type McpFixtureContext,
  parseMcpJson,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const OK = 200;
const NO_CONTENT = 204;
const UNAUTHORIZED = 401;
const FORBIDDEN = 403;

let testDb: TestDatabase;
let auth: AuthApp;
let ctx: McpFixtureContext;
let teamA: TeamFixture;
let teamB: TeamFixture;
let ownerA: UserFixture;
let memberA: UserFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  ctx = { testDb, auth };
  [teamA, teamB] = await Promise.all([
    createTeam(ctx, 'Team A'),
    createTeam(ctx, 'Team B'),
  ]);
  [ownerA, memberA] = await Promise.all([
    createMember(ctx, teamA, 'owner'),
    createMember(ctx, teamA, 'member'),
  ]);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('RFC 9728 Protected Resource Metadata', () => {
  it('oauth-protected-resource 메타데이터를 반환한다', async () => {
    const res = await fetch(`${auth.baseUrl}${OAUTH_PROTECTED_RESOURCE_PATH}`);
    expect(res.status).toBe(OK);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      resource: `${APP_ORIGIN}${MCP_PATH}`,
      authorization_servers: [APP_ORIGIN],
      scopes_supported: AgentScope.options,
      bearer_methods_supported: ['header'],
    });
  });
});

describe('PAT 발급 · 목록 · 폐기 REST API', () => {
  it('토큰 원문은 생성 시 1회만 반환하고 DB에는 해시만 저장하며 감사 로그를 남긴다', async () => {
    const created = await createPat(auth, teamA, memberA.cookie, {
      name: '로컬 Claude Code',
      scopes: ['read', 'write'],
    });
    expect(created.token.startsWith('pat_')).toBe(true);
    expect(created.grant.grantType).toBe('pat');

    const stored = await testDb.db
      .tenant(teamA.id)
      .agentGrant.findUniqueOrThrow({
        where: { id: created.grant.id },
      });
    expect(stored.tokenHash).toBe(sha256Hex(created.token));
    expect(stored.tokenHash).not.toBe(created.token);

    const listRes = await restRequest(
      auth,
      `/workspaces/${teamA.slug}/agent-grants`,
      memberA.cookie,
    );
    expect(listRes.status).toBe(OK);
    const list = (await listRes.json()) as AgentGrantList;
    expect(list.items.some((item) => item.id === created.grant.id)).toBe(true);
    expect(JSON.stringify(list)).not.toContain(created.token);

    const revokeRes = await restRequest(
      auth,
      `/workspaces/${teamA.slug}/agent-grants/${created.grant.id}`,
      memberA.cookie,
      { method: 'DELETE' },
    );
    expect(revokeRes.status).toBe(NO_CONTENT);

    const audits = await testDb.db.tenant(teamA.id).auditLog.findMany({
      where: { targetId: created.grant.id },
    });
    const actions = audits.map((a) => a.action);
    expect(actions).toContain(AuditAction.AgentGrantCreate);
    expect(actions).toContain(AuditAction.AgentGrantRevoke);
  });
});

describe('/mcp 가드 · 인증 · get_context 도구', () => {
  it('Bearer 없이 요청하면 세션 쿠키가 있어도 401과 WWW-Authenticate 헤더를 반환한다', async () => {
    const res = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      { cookie: memberA.cookie },
    );
    expect(res.status).toBe(UNAUTHORIZED);
    expect(res.headers.get('www-authenticate')).toContain(
      `resource_metadata="${APP_ORIGIN}${OAUTH_PROTECTED_RESOURCE_PATH}"`,
    );
  });

  it('허용되지 않은 Origin 헤더는 403으로 차단한다', async () => {
    const res = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      { origin: 'https://evil.example.com' },
    );
    expect(res.status).toBe(FORBIDDEN);
  });

  it('유효한 PAT로 initialize · tools/list · get_context를 호출하고 스코프·프로젝트 교집합을 반환한다', async () => {
    const pat = await createPat(auth, teamA, memberA.cookie, {
      name: 'Propose Only',
      scopes: ['read', 'propose'],
      projectIds: [teamA.projectDirectId],
    });
    const authHeader = { authorization: `Bearer ${pat.token}` };

    const initRes = await mcpCall(
      auth,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'test-client', version: '1.0.0' },
        },
      },
      authHeader,
    );
    expect(initRes.status).toBe(OK);
    const initJson = (await parseMcpJson(initRes)) as {
      result?: { serverInfo?: { name: string } };
    };
    expect(initJson.result?.serverInfo?.name).toBe('polaris-atlas');

    const listRes = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      authHeader,
    );
    expect(listRes.status).toBe(OK);
    const listJson = (await parseMcpJson(listRes)) as {
      result?: { tools?: { name: string }[] };
    };
    expect(listJson.result?.tools?.map((t) => t.name)).toContain('get_context');

    const callRes = await mcpCall(
      auth,
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'get_context', arguments: {} },
      },
      authHeader,
    );
    expect(callRes.status).toBe(OK);
    const callJson = (await parseMcpJson(callRes)) as {
      result?: { content?: { type: string; text: string }[] };
    };
    const text = callJson.result?.content?.[0]?.text;
    expect(text).toBeDefined();
    const data = JSON.parse(text ?? '{}') as McpContextOutput;
    expect(data.workspace.id).toBe(teamA.id);
    expect(data.workspace.id).not.toBe(teamB.id);
    expect(data.agentGuide.content).toBe('항상 한국어로 답변한다.');
    expect(data.grant.restrictedToProjects).toBe(true);
    expect(data.projects).toHaveLength(1);
    expect(data.projects[0]).toMatchObject({
      id: teamA.projectDirectId,
      key: 'ATLAS',
      planningWritePolicy: 'direct_all',
      effectivePlanningWritePolicy: 'propose_all',
    });
  });

  it('폐기된 토큰과 팀에서 제거된 멤버의 토큰은 즉시 401로 차단된다', async () => {
    const revokedPat = await createPat(auth, teamA, memberA.cookie, {
      name: 'To Revoke',
      scopes: ['read'],
    });
    await restRequest(
      auth,
      `/workspaces/${teamA.slug}/agent-grants/${revokedPat.grant.id}`,
      memberA.cookie,
      { method: 'DELETE' },
    );
    const revokedRes = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      { authorization: `Bearer ${revokedPat.token}` },
    );
    expect(revokedRes.status).toBe(UNAUTHORIZED);

    const leaving = await createMember(ctx, teamA, 'member');
    const leavingPat = await createPat(auth, teamA, leaving.cookie, {
      name: 'Leaving Member PAT',
      scopes: ['read'],
    });
    const removed = await restRequest(
      auth,
      `/workspaces/${teamA.slug}/members/${leaving.id}`,
      ownerA.cookie,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);

    const afterRemove = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      { authorization: `Bearer ${leavingPat.token}` },
    );
    expect(afterRemove.status).toBe(UNAUTHORIZED);
  });

  it('120KB가 넘는 한글 /mcp 본문도 413 없이 JSON-RPC로 처리한다', async () => {
    const pat = await createPat(auth, teamA, memberA.cookie, {
      name: 'Large Payload PAT',
      scopes: ['read'],
    });
    const largeText = '가'.repeat(40_000);
    const res = await mcpCall(
      auth,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'get_context', arguments: { note: largeText } },
      },
      { authorization: `Bearer ${pat.token}` },
    );
    expect(res.status).toBe(OK);
    const body = (await parseMcpJson(res)) as { result?: unknown };
    expect(body.result).toBeDefined();
  });
});
