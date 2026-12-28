import {
  OAUTH_AUTH_SERVER_METADATA_PATH,
  OAUTH_AUTHORIZE_PATH,
  OAUTH_TOKEN_PATH,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createTeam,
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

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let clientId: string;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'OAuth Rules Team');
  member = await createMember(ctx, team, 'member');
  clientId = await registerDcrClient(auth, 'Rules Client');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

const decide = (extra: Record<string, unknown>) =>
  postOAuthJson(
    auth,
    `${OAUTH_AUTHORIZE_PATH}/decision`,
    {
      clientId,
      redirectUri: OAUTH_REDIRECT_URI,
      state: 'state-123',
      codeChallenge: OAUTH_CHALLENGE,
      resource: OAUTH_RESOURCE,
      workspaceSlug: team.slug,
      projectIds: [],
      scopes: ['read'],
      ...extra,
    },
    member.cookie,
  );

async function redirectParams(res: Response): Promise<URLSearchParams> {
  expect(res.status).toBe(OK);
  const { redirectTo } = (await res.json()) as { redirectTo: string };
  return new URL(redirectTo).searchParams;
}

async function expectError(res: Response, error: string): Promise<void> {
  expect(res.status).toBe(BAD_REQUEST);
  expect(await res.json()).toMatchObject({ error });
}

describe('인가 응답의 iss (RFC 9207)', () => {
  it('승인과 거부 모두 메타데이터의 issuer와 같은 값을 담는다', async () => {
    const metadata = (await (
      await fetch(`${auth.baseUrl}${OAUTH_AUTH_SERVER_METADATA_PATH}`)
    ).json()) as Record<string, unknown>;
    expect(metadata['authorization_response_iss_parameter_supported']).toBe(
      true,
    );

    const approved = await redirectParams(
      await decide({ decision: 'approve' }),
    );
    expect(approved.get('code')).toBeTruthy();
    expect(approved.get('iss')).toBe(metadata['issuer']);

    const denied = await redirectParams(await decide({ decision: 'deny' }));
    expect(denied.get('error')).toBe('access_denied');
    expect(denied.get('iss')).toBe(metadata['issuer']);
  });
});

describe('state는 선택 (MCP 규격에서 필수가 아니다)', () => {
  const authorize = (extra: Record<string, string>) =>
    fetch(
      `${auth.baseUrl}${OAUTH_AUTHORIZE_PATH}?${authorizeQs(clientId, extra)}`,
      { redirect: 'manual' },
    );

  it('보낸 state는 승인 · 거부 응답에 그대로 돌려준다', async () => {
    expect((await authorize({ state: 'state-123' })).status).toBe(FOUND);
    for (const decision of ['approve', 'deny']) {
      const params = await redirectParams(await decide({ decision }));
      expect(params.get('state')).toBe('state-123');
    }
  });

  it('보내지 않아도 연결되고, 응답에 state를 만들어 넣지 않는다', async () => {
    expect((await authorize({})).status).toBe(FOUND);
    for (const decision of ['approve', 'deny']) {
      const params = await redirectParams(
        await decide({ decision, state: undefined }),
      );
      expect(params.has('state')).toBe(false);
      expect(params.get('iss')).toBeTruthy();
    }
  });
});

describe('리프레시의 client_id 필수', () => {
  it('없거나 다르면 거절하고, 리프레시 토큰은 그대로 살아 있다', async () => {
    const code = await approveAuthCode(auth, {
      team,
      cookie: member.cookie,
      clientId,
    });
    const issued = await postOAuthJson(auth, OAUTH_TOKEN_PATH, {
      grant_type: 'authorization_code',
      code,
      code_verifier: OAUTH_VERIFIER,
      redirect_uri: OAUTH_REDIRECT_URI,
      client_id: clientId,
    });
    const { refresh_token: refreshToken } = (await issued.json()) as {
      refresh_token: string;
    };
    const refresh = (extra: Record<string, string>) =>
      postOAuthJson(auth, OAUTH_TOKEN_PATH, {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        ...extra,
      });

    await expectError(await refresh({}), 'invalid_request');
    await expectError(await refresh({ client_id: 'other' }), 'invalid_grant');
    expect((await refresh({ client_id: clientId })).status).toBe(OK);
  });
});
