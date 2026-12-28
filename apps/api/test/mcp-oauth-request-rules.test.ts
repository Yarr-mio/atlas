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

describe('state 필수', () => {
  const authorize = (state: string) =>
    fetch(
      `${auth.baseUrl}${OAUTH_AUTHORIZE_PATH}?${authorizeQs(clientId, { state })}`,
      { redirect: 'manual' },
    );

  it('state가 없는 인가 요청은 동의 화면으로 보내지 않는다', async () => {
    await expectError(await authorize(''), 'invalid_request');
    expect((await authorize('state-123')).status).toBe(FOUND);
  });

  it('동의 화면을 거치지 않고 결정만 보내도 거절한다', async () => {
    await expectError(
      await decide({ decision: 'approve', state: undefined }),
      'invalid_request',
    );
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
