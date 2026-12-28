import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  MCP_BATCH_MAX,
  MCP_USER_REQUEST_PER_MIN,
} from '@/mcp/core/rate-limiter.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  mcpCall,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const OK = 200;
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;
const TOO_MANY_REQUESTS = 429;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;

const pings = (count: number) =>
  Array.from({ length: count }, (_, id) => ({
    jsonrpc: '2.0',
    id,
    method: 'ping',
  }));

const send = (token: string, body: unknown) =>
  mcpCall(auth, body, { authorization: `Bearer ${token}` });

async function tokenOf(user: UserFixture, name: string): Promise<string> {
  const created = await createPat(auth, team, user.cookie, {
    name,
    scopes: ['read'],
  });
  return created.token;
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  team = await createTeam({ testDb, auth }, 'Request Limit');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('/mcp 요청 수 제한', () => {
  it('한 번에 묶어 보낼 수 있는 요청 수를 넘으면 400', async () => {
    const user = await createMember({ testDb, auth }, team, 'member');
    const token = await tokenOf(user, 'Batch');
    expect((await send(token, pings(MCP_BATCH_MAX))).status).toBe(OK);

    const res = await send(token, pings(MCP_BATCH_MAX + 1));
    expect(res.status).toBe(BAD_REQUEST);
    expect(await res.json()).toMatchObject({ code: ErrorCode.RequestInvalid });
  });

  it('도구 호출이 아닌 요청도 세고, 묶음은 든 만큼 센다. 한도는 사용자마다 따로다', async () => {
    const [busy, teammate] = await Promise.all([
      createMember({ testDb, auth }, team, 'member'),
      createMember({ testDb, auth }, team, 'member'),
    ]);
    const [first, second, other] = await Promise.all([
      tokenOf(busy, 'First'),
      tokenOf(busy, 'Second'),
      tokenOf(teammate, 'Other'),
    ]);
    const overLimit = MCP_USER_REQUEST_PER_MIN / MCP_BATCH_MAX + 5;
    const statuses = await Promise.all(
      Array.from({ length: overLimit }, async () => {
        const res = await send(first, pings(MCP_BATCH_MAX));
        return res.status;
      }),
    );
    expect(statuses).toContain(OK);
    expect(statuses).toContain(TOO_MANY_REQUESTS);

    // 토큰을 바꿔도 같은 사용자의 한도를 쓴다
    const limited = await send(second, pings(MCP_BATCH_MAX));
    expect(limited.status).toBe(TOO_MANY_REQUESTS);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await limited.json()).toMatchObject({
      code: ErrorCode.AgentRateLimited,
    });

    expect((await send(other, pings(1))).status).toBe(OK);
  });

  it('서버가 본문을 읽지 못한 요청은 처리하지 않는다', async () => {
    const user = await createMember({ testDb, auth }, team, 'member');
    const token = await tokenOf(user, 'Unparsed');
    // 끝의 NBSP 때문에 본문이 해석되지 않지만, MCP SDK는 원문을 직접 읽어 처리한다
    const res = await mcpCall(auth, pings(MCP_BATCH_MAX + 1), {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json\u00a0',
    });
    expect(res.status).toBe(BAD_REQUEST);
    expect(await res.json()).toMatchObject({ code: ErrorCode.RequestInvalid });
  });

  it('너무 큰 묶음을 되풀이해 보내도 한도에 걸린다', async () => {
    const user = await createMember({ testDb, auth }, team, 'member');
    const token = await tokenOf(user, 'Oversized');
    const attempts = MCP_USER_REQUEST_PER_MIN / MCP_BATCH_MAX + 5;
    const statuses = await Promise.all(
      Array.from({ length: attempts }, async () => {
        const res = await send(token, pings(MCP_BATCH_MAX + 1));
        return res.status;
      }),
    );
    expect(statuses).toContain(BAD_REQUEST);
    expect(statuses).toContain(TOO_MANY_REQUESTS);
  });

  it('토큰이 없는 요청은 한도와 무관하게 401', async () => {
    const res = await mcpCall(auth, pings(MCP_BATCH_MAX + 1));
    expect(res.status).toBe(UNAUTHORIZED);
  });
});
