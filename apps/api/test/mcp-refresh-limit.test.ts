import { OAUTH_TOKEN_PATH } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sha256Hex } from '@/common/crypto/token.ts';
import { MCP_TOKEN_WRITE_PER_MIN } from '@/mcp/core/rate-limiter.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createTeam,
  mcpCall,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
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
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const OK = 200;
const TOO_MANY_REQUESTS = 429;
const RATE_LIMITED = 'agent.rate_limited';
/** 연결 하나가 1분에 토큰을 새로 받을 수 있는 횟수 */
const REFRESH_LIMIT = 10;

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
  team = await createTeam(ctx, 'Refresh Limit');
  member = await createMember(ctx, team, 'member');
  clientId = await registerDcrClient(auth, 'Refresh Client');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

/** 동의부터 다시 해서 새 연결을 만든다 */
async function connect(): Promise<Tokens> {
  const code = await approveAuthCode(auth, {
    team,
    cookie: member.cookie,
    clientId,
  });
  const res = await postOAuthJson(auth, OAUTH_TOKEN_PATH, {
    grant_type: 'authorization_code',
    code,
    code_verifier: OAUTH_VERIFIER,
    redirect_uri: OAUTH_REDIRECT_URI,
    client_id: clientId,
    resource: OAUTH_RESOURCE,
  });
  expect(res.status).toBe(OK);
  return (await res.json()) as Tokens;
}

const refresh = (tokens: Tokens) =>
  postOAuthJson(auth, OAUTH_TOKEN_PATH, {
    grant_type: 'refresh_token',
    refresh_token: tokens.refresh_token,
    client_id: clientId,
  });

/** 없는 문서에 링크를 건다. 문서는 못 찾아도 쓰기 한도는 센다 */
async function writeCodes(token: string, times: number): Promise<string[]> {
  const results = await Promise.all(
    Array.from({ length: times }, () =>
      callMcpTool<{ code: string }>(auth, token, 'link_items', {
        projectKey: 'ATLAS',
        sourceDocumentId: randomUUID(),
        sourceItemId: randomUUID(),
        targetDocumentId: randomUUID(),
        targetItemId: randomUUID(),
      }),
    ),
  );
  return results.map((result) => result.body.code);
}

describe('토큰을 새로 받아도 이어지는 사용량 한도', () => {
  it('쓰기 한도를 다 쓴 연결은 리프레시한 토큰으로도 더 쓰지 못한다', async () => {
    const first = await connect();
    const used = await writeCodes(first.access_token, MCP_TOKEN_WRITE_PER_MIN);
    expect(used).not.toContain(RATE_LIMITED);

    const rotated = await refresh(first);
    expect(rotated.status).toBe(OK);
    const second = (await rotated.json()) as Tokens;
    expect(await writeCodes(second.access_token, 5)).toContain(RATE_LIMITED);
  });

  it('다시 동의해 만든 새 연결은 자기 한도를 따로 쓴다', async () => {
    const other = await connect();
    expect(await writeCodes(other.access_token, 1)).not.toContain(RATE_LIMITED);
  });
});

describe('리프레시 횟수 제한', () => {
  it('연결마다 분당 횟수를 넘으면 429이고, 쓰던 토큰은 그대로 살아 있다', async () => {
    let tokens = await connect();
    const statuses: number[] = [];
    for (let i = 0; i <= REFRESH_LIMIT + 1; i += 1) {
      const res = await refresh(tokens);
      statuses.push(res.status);
      if (res.status !== OK) {
        break;
      }
      tokens = (await res.json()) as Tokens;
    }
    expect(statuses.at(-1)).toBe(TOO_MANY_REQUESTS);
    expect(statuses.length).toBeGreaterThan(REFRESH_LIMIT);

    const grant = await testDb.db.tenant(team.id).agentGrant.findUniqueOrThrow({
      where: { refreshHash: sha256Hex(tokens.refresh_token) },
    });
    expect(grant.refreshConsumedAt).toBeNull();
    const alive = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { authorization: `Bearer ${tokens.access_token}` },
    );
    expect(alive.status).toBe(OK);

    expect((await refresh(await connect())).status).toBe(OK);
  });
});
