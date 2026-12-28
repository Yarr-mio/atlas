import { OAUTH_TOKEN_PATH } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createTeam,
  mcpCall,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import {
  approveAuthCode,
  OAUTH_REDIRECT_URI,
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
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;

interface Tokens {
  access_token: string;
  refresh_token: string;
}

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let clientId: string;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'OAuth Code Team');
  member = await createMember(ctx, team, 'member');
  clientId = await registerDcrClient(auth, 'Code Client');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

const newCode = () =>
  approveAuthCode(auth, { team, cookie: member.cookie, clientId });

const exchange = (code: string, codeVerifier = OAUTH_VERIFIER) =>
  postOAuthJson(auth, OAUTH_TOKEN_PATH, {
    grant_type: 'authorization_code',
    code,
    code_verifier: codeVerifier,
    redirect_uri: OAUTH_REDIRECT_URI,
    client_id: clientId,
  });

const refresh = (refreshToken: string) =>
  postOAuthJson(auth, OAUTH_TOKEN_PATH, {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
  });

async function tokensOf(res: Response): Promise<Tokens> {
  expect(res.status).toBe(OK);
  return (await res.json()) as Tokens;
}

async function mcpStatus(accessToken: string): Promise<number> {
  const res = await mcpCall(
    auth,
    { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    { authorization: `Bearer ${accessToken}` },
  );
  return res.status;
}

async function expectInvalidGrant(res: Response): Promise<void> {
  expect(res.status).toBe(BAD_REQUEST);
  expect(await res.json()).toMatchObject({ error: 'invalid_grant' });
}

describe('인가 코드 재사용', () => {
  it('같은 코드가 다시 오면 그 코드로 만든 연결을 해제한다', async () => {
    const code = await newCode();
    const tokens = await tokensOf(await exchange(code));
    expect(await mcpStatus(tokens.access_token)).toBe(OK);

    await expectInvalidGrant(await exchange(code));

    expect(await mcpStatus(tokens.access_token)).toBe(UNAUTHORIZED);
    await expectInvalidGrant(await refresh(tokens.refresh_token));
  });

  it('그사이 새로 받은 토큰도 함께 해제하고, 다른 연결은 그대로 둔다', async () => {
    const code = await newCode();
    const first = await tokensOf(await exchange(code));
    const rotated = await tokensOf(await refresh(first.refresh_token));
    const other = await tokensOf(await exchange(await newCode()));

    await expectInvalidGrant(await exchange(code));

    expect(await mcpStatus(rotated.access_token)).toBe(UNAUTHORIZED);
    expect(await mcpStatus(other.access_token)).toBe(OK);
  });

  it('코드만 알고 검증값(code_verifier)을 모르는 요청으로는 해제되지 않는다', async () => {
    const code = await newCode();
    const tokens = await tokensOf(await exchange(code));

    await expectInvalidGrant(await exchange(code, 'x'.repeat(64)));

    expect(await mcpStatus(tokens.access_token)).toBe(OK);
  });
});
