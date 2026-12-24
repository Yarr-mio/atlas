import {
  AgentScope,
  type McpContextOutput,
  type MyAgentGrantList,
  MCP_PATH,
  OAUTH_AUTH_SERVER_METADATA_PATH,
  OAUTH_AUTHORIZE_PATH,
  OAUTH_PROTECTED_RESOURCE_PATH,
  OAUTH_REGISTER_PATH,
  OAUTH_REVOKE_PATH,
  OAUTH_TOKEN_PATH,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
  approveAuthCode,
  authorizeQs,
  OAUTH_CHALLENGE,
  OAUTH_REDIRECT_URI,
  OAUTH_RESOURCE,
  OAUTH_VERIFIER,
  postOAuthJson,
  registerDcrClient,
} from './support/oauth-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const OK = 200;
const FOUND = 302;
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;
const NO_CONTENT = 204;

let testDb: TestDatabase;
let auth: AuthApp;
let ctx: McpFixtureContext;
let teamA: TeamFixture;
let teamB: TeamFixture;
let member: UserFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  ctx = { testDb, auth };
  [teamA, teamB] = await Promise.all([
    createTeam(ctx, 'Team A'),
    createTeam(ctx, 'Team B'),
  ]);
  member = await createMember(ctx, teamA, 'member');
  await testDb.db.tenant(teamB.id).workspaceMember.create({
    data: { workspaceId: teamB.id, userId: member.id, role: 'member' },
  });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('RFC 8414 · RFC 9728 · DCR · authorize 검증', () => {
  it('oauth-authorization-server · protected-resource 메타데이터를 반환한다', async () => {
    const [asRes, prRes, prAliasRes] = await Promise.all([
      fetch(`${auth.baseUrl}${OAUTH_AUTH_SERVER_METADATA_PATH}`),
      fetch(`${auth.baseUrl}${OAUTH_PROTECTED_RESOURCE_PATH}`),
      fetch(`${auth.baseUrl}${OAUTH_PROTECTED_RESOURCE_PATH}/mcp`),
    ]);
    expect([asRes.status, prRes.status, prAliasRes.status]).toEqual([
      OK,
      OK,
      OK,
    ]);
    expect(await asRes.json()).toMatchObject({
      issuer: APP_ORIGIN,
      authorization_endpoint: `${APP_ORIGIN}${OAUTH_AUTHORIZE_PATH}`,
      token_endpoint: `${APP_ORIGIN}${OAUTH_TOKEN_PATH}`,
      registration_endpoint: `${APP_ORIGIN}${OAUTH_REGISTER_PATH}`,
      revocation_endpoint: `${APP_ORIGIN}${OAUTH_REVOKE_PATH}`,
      code_challenge_methods_supported: ['S256'],
      scopes_supported: AgentScope.options,
      client_id_metadata_document_supported: true,
    });
    const prExpected = {
      resource: `${APP_ORIGIN}${MCP_PATH}`,
      authorization_servers: [APP_ORIGIN],
      scopes_supported: AgentScope.options,
      bearer_methods_supported: ['header'],
    };
    expect(await prRes.json()).toEqual(prExpected);
    expect(await prAliasRes.json()).toEqual(prExpected);
  });

  it('잘못된 redirect_uri는 400으로 거부하고 비로그인 authorize는 /login으로 보낸다', async () => {
    const clientId = await registerDcrClient(auth, 'Authorize Check');
    const badQs = authorizeQs(clientId, {
      redirect_uri: 'https://evil.example.com/cb',
    });
    const badRes = await fetch(
      `${auth.baseUrl}${OAUTH_AUTHORIZE_PATH}?${badQs}`,
      { redirect: 'manual' },
    );
    expect(badRes.status).toBe(BAD_REQUEST);
    const okRes = await fetch(
      `${auth.baseUrl}${OAUTH_AUTHORIZE_PATH}?${authorizeQs(clientId, { state: 'abc' })}`,
      { redirect: 'manual' },
    );
    expect(okRes.status).toBe(FOUND);
    expect(okRes.headers.get('location')).toBe(`${APP_ORIGIN}/login`);
    expect(okRes.headers.get('set-cookie')).toContain('polaris_oauth_return=');
  });
});

describe('OAuth 2.1 전체 흐름 · 로테이션 · 재사용 탐지 · 폐기', () => {
  it('동의 → PKCE 교환 → /mcp 호출 → 리프레시 로테이션 → 재사용 폐기', async () => {
    const clientId = await registerDcrClient(auth, 'Claude Flow');
    const code = await approveAuthCode(auth, {
      team: teamA,
      cookie: member.cookie,
      clientId,
    });
    const badPkce = await postOAuthJson(auth, OAUTH_TOKEN_PATH, {
      grant_type: 'authorization_code',
      code,
      code_verifier: 'wrong-verifier-value-that-is-at-least-43-chars',
      redirect_uri: OAUTH_REDIRECT_URI,
      client_id: clientId,
    });
    expect(badPkce.status).toBe(BAD_REQUEST);

    const tokenRes = await postOAuthJson(auth, OAUTH_TOKEN_PATH, {
      grant_type: 'authorization_code',
      code,
      code_verifier: OAUTH_VERIFIER,
      redirect_uri: OAUTH_REDIRECT_URI,
      client_id: clientId,
      resource: OAUTH_RESOURCE,
    });
    expect(tokenRes.status).toBe(OK);
    const first = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
    };
    expect(
      (
        await postOAuthJson(auth, OAUTH_TOKEN_PATH, {
          grant_type: 'authorization_code',
          code,
          code_verifier: OAUTH_VERIFIER,
          redirect_uri: OAUTH_REDIRECT_URI,
          client_id: clientId,
        })
      ).status,
    ).toBe(BAD_REQUEST);

    const mcpRes = await mcpCall(
      auth,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'get_context', arguments: {} },
      },
      { authorization: `Bearer ${first.access_token}` },
    );
    const mcpJson = (await parseMcpJson(mcpRes)) as {
      result?: { content?: { text: string }[] };
    };
    const ctxOut = JSON.parse(
      mcpJson.result?.content?.[0]?.text ?? '{}',
    ) as McpContextOutput;
    expect(ctxOut.grant.grantType).toBe('oauth');
    expect(ctxOut.grant.scopes).toEqual(['read', 'qa:write']);

    const rotRes = await postOAuthJson(auth, OAUTH_TOKEN_PATH, {
      grant_type: 'refresh_token',
      refresh_token: first.refresh_token,
      client_id: clientId,
    });
    const rotated = (await rotRes.json()) as { access_token: string };
    const callList = (tok: string, id: number) =>
      mcpCall(
        auth,
        { jsonrpc: '2.0', id, method: 'tools/list' },
        { authorization: `Bearer ${tok}` },
      );
    const reuse = postOAuthJson(auth, OAUTH_TOKEN_PATH, {
      grant_type: 'refresh_token',
      refresh_token: first.refresh_token,
      client_id: clientId,
    });
    expect((await callList(first.access_token, 2)).status).toBe(UNAUTHORIZED);
    expect((await reuse).status).toBe(BAD_REQUEST);
    expect((await callList(rotated.access_token, 3)).status).toBe(UNAUTHORIZED);
  });

  it('consent-context · deny · switch-account를 처리한다', async () => {
    const clientId = await registerDcrClient(auth, 'Consent Check');
    const qs = authorizeQs(clientId, {
      scope: 'read qa:write',
      state: 'ctx-1',
    });
    const ctxRes = await fetch(`${auth.baseUrl}/oauth/consent-context?${qs}`, {
      headers: { cookie: member.cookie },
    });
    expect(ctxRes.status).toBe(OK);
    expect(await ctxRes.json()).toMatchObject({
      client: { clientName: 'Consent Check', verified: false },
      requestedScopes: ['read', 'qa:write'],
    });

    const denyRes = await postOAuthJson(
      auth,
      `${OAUTH_AUTHORIZE_PATH}/decision`,
      {
        decision: 'deny',
        clientId,
        redirectUri: OAUTH_REDIRECT_URI,
        state: 'ctx-1',
        codeChallenge: OAUTH_CHALLENGE,
        resource: OAUTH_RESOURCE,
        projectIds: [],
      },
      member.cookie,
    );
    const { redirectTo } = (await denyRes.json()) as { redirectTo: string };
    expect(new URL(redirectTo).searchParams.get('error')).toBe('access_denied');

    const switchUser = await createMember(ctx, teamA, 'member');
    const switchRes = await postOAuthJson(
      auth,
      '/oauth/switch-account',
      { returnTo: `/oauth/consent?${qs}` },
      switchUser.cookie,
    );
    expect(await switchRes.json()).toEqual({ redirectTo: '/login' });
    expect(switchRes.headers.get('set-cookie')).toContain(
      'polaris_oauth_return=',
    );
  });

  it('form-urlencoded 교환 · revoke · /me/agent-grants가 동작한다', async () => {
    const clientId = await registerDcrClient(auth, 'Revoke App');
    const code = await approveAuthCode(
      auth,
      { team: teamA, cookie: member.cookie, clientId },
      'rev-1',
    );
    const tokenRes = await fetch(`${auth.baseUrl}${OAUTH_TOKEN_PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: OAUTH_VERIFIER,
        redirect_uri: OAUTH_REDIRECT_URI,
        client_id: clientId,
      }).toString(),
    });
    expect(tokenRes.status).toBe(OK);
    const issued = (await tokenRes.json()) as { access_token: string };
    const patB = await createPat(auth, teamB, member.cookie, {
      name: 'Team B PAT',
      scopes: ['read'],
    });
    const myList = (await (
      await restRequest(auth, '/me/agent-grants', member.cookie)
    ).json()) as MyAgentGrantList;
    expect(myList.items.some((i) => i.workspace.id === teamA.id)).toBe(true);
    expect(myList.items.some((i) => i.workspace.id === teamB.id)).toBe(true);

    const revoke = (token: string) =>
      postOAuthJson(auth, OAUTH_REVOKE_PATH, { token });
    expect((await revoke(issued.access_token)).status).toBe(OK);
    const afterRevoke = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      { authorization: `Bearer ${issued.access_token}` },
    );
    expect(afterRevoke.status).toBe(UNAUTHORIZED);
    expect((await revoke('oat_missing')).status).toBe(OK);
    const delPath = `/me/agent-grants/${patB.grant.id}`;
    const delRes = await restRequest(auth, delPath, member.cookie, {
      method: 'DELETE',
    });
    expect(delRes.status).toBe(NO_CONTENT);
  });
});
