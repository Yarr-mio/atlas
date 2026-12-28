import { OAUTH_REGISTER_PATH, OAUTH_TOKEN_PATH } from '@polaris/schema';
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
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;
const TOO_MANY_REQUESTS = 429;
const CONCURRENCY = 3;
const DCR_BURST = 12;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'OAuth Sec Team');
  member = await createMember(ctx, team, 'member');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('OAuth 2.1 보안 회귀 테스트 (#10 · #16)', () => {
  it('인가 코드와 리프레시 토큰 동시 교환 시 1회만 허용되고 재사용은 폐기된다', async () => {
    const clientId = await registerDcrClient(auth, 'Race Client');
    const issueCode = () =>
      approveAuthCode(auth, { team, cookie: member.cookie, clientId });
    const exchangeCode = (code: string) =>
      postOAuthJson(auth, OAUTH_TOKEN_PATH, {
        grant_type: 'authorization_code',
        code,
        code_verifier: OAUTH_VERIFIER,
        redirect_uri: OAUTH_REDIRECT_URI,
        client_id: clientId,
        resource: OAUTH_RESOURCE,
      });
    const code = await issueCode();
    const codeAttempts = await Promise.all(
      Array.from({ length: CONCURRENCY }, () => exchangeCode(code)),
    );
    const codeOk = codeAttempts.filter((r) => r.status === OK);
    const codeFail = codeAttempts.filter((r) => r.status === BAD_REQUEST);
    expect(codeOk).toHaveLength(1);
    expect(codeFail).toHaveLength(CONCURRENCY - 1);

    // 위의 연결은 코드 재사용으로 이미 끊겼으므로, 새 코드로 연결해 리프레시 토큰을 본다
    const exchanged = await exchangeCode(await issueCode());
    expect(exchanged.status).toBe(OK);
    const first = (await exchanged.json()) as {
      access_token: string;
      refresh_token: string;
    };
    const refreshAttempts = await Promise.all(
      Array.from({ length: CONCURRENCY }, () =>
        postOAuthJson(auth, OAUTH_TOKEN_PATH, {
          grant_type: 'refresh_token',
          refresh_token: first.refresh_token,
          client_id: clientId,
        }),
      ),
    );
    const refreshOk = refreshAttempts.filter((r) => r.status === OK);
    expect(refreshOk).toHaveLength(1);
    const rotated = (await refreshOk[0]!.json()) as { access_token: string };
    const after = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      { authorization: `Bearer ${rotated.access_token}` },
    );
    expect(after.status).toBe(UNAUTHORIZED);
  });

  it('DCR은 허용 필드만 저장·만료시각 설정하고 과다 요청은 429로 제한한다', async () => {
    const res = await postOAuthJson(auth, OAUTH_REGISTER_PATH, {
      client_name: 'Junk Filter App',
      redirect_uris: ['http://127.0.0.1/callback'],
      junk_field: 'x'.repeat(20_000),
    });
    expect(res.status).toBe(201);
    const created = (await res.json()) as { client_id: string };
    const stored = await testDb.db.global.oAuthClient.findUniqueOrThrow({
      where: { clientId: created.client_id },
    });
    expect(stored.expiresAt).toBeInstanceOf(Date);
    expect(
      (stored.metadataJson as Record<string, unknown>)['junk_field'],
    ).toBeUndefined();

    const burst = await Promise.all(
      Array.from({ length: DCR_BURST }, (_, i) =>
        postOAuthJson(auth, OAUTH_REGISTER_PATH, {
          client_name: `Burst ${i}`,
          redirect_uris: ['http://127.0.0.1/callback'],
        }),
      ),
    );
    expect(burst.some((r) => r.status === TOO_MANY_REQUESTS)).toBe(true);
  });
});
