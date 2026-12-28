import { EmailCodePolicy, OAUTH_REGISTER_PATH } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CREATED = 201;
const NO_CONTENT = 204;
const TOO_MANY_REQUESTS = 429;
/** 앱 등록은 IP당 분당 10회 */
const DCR_LIMIT = 10;

let testDb: TestDatabase;
/** nginx 한 대 뒤에 있는 서버 */
let proxied: AuthApp;
/** 프록시 없이 바로 열린 서버 */
let direct: AuthApp;

beforeAll(async () => {
  testDb = await startTestDatabase();
  proxied = await startAuthApp(testDb.databaseUrl, { trustProxyHops: 1 });
  direct = await startAuthApp(testDb.databaseUrl);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all([proxied.app.close(), direct.app.close()]);
  await testDb.stop();
});

async function post(
  app: AuthApp,
  path: string,
  forwardedFor: string,
  body: unknown,
): Promise<number> {
  const res = await fetch(`${app.baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': forwardedFor,
    },
    body: JSON.stringify(body),
  });
  return res.status;
}

const register = (app: AuthApp, forwardedFor: string) =>
  post(app, OAUTH_REGISTER_PATH, forwardedFor, {
    client_name: 'Client IP App',
    redirect_uris: ['http://127.0.0.1/callback'],
  });

const registerTimes = (
  app: AuthApp,
  times: number,
  ipOf: (i: number) => string,
) =>
  Promise.all(Array.from({ length: times }, (_, i) => register(app, ipOf(i))));

describe('프록시 뒤의 요청자 IP (TRUST_PROXY_HOPS)', () => {
  it('한 사용자가 한도를 채워도 다른 사용자의 앱 등록을 막지 않는다', async () => {
    const statuses = await registerTimes(
      proxied,
      DCR_LIMIT + 1,
      () => '203.0.113.1',
    );
    expect(statuses).toContain(TOO_MANY_REQUESTS);
    expect(await register(proxied, '203.0.113.2')).toBe(CREATED);
  });

  it('요청자가 X-Forwarded-For 앞에 지어낸 IP로는 한도를 피하지 못한다', async () => {
    const statuses = await registerTimes(
      proxied,
      DCR_LIMIT + 1,
      (i) => `198.51.100.${i}, 203.0.113.3`,
    );
    expect(statuses).toContain(TOO_MANY_REQUESTS);
  });

  it('프록시를 믿지 않는 서버는 X-Forwarded-For를 무시한다', async () => {
    const statuses = await registerTimes(
      direct,
      DCR_LIMIT + 1,
      (i) => `203.0.113.${i}`,
    );
    expect(statuses).toContain(TOO_MANY_REQUESTS);
  });

  it('이메일 인증번호의 IP당 한도도 사용자마다 따로 센다', async () => {
    const send = (forwardedFor: string) =>
      post(proxied, '/auth/email/code', forwardedFor, {
        email: `${randomUUID()}@example.com`,
      });
    for (let i = 0; i < EmailCodePolicy.perIpPerHour; i += 1) {
      expect(await send('203.0.113.10')).toBe(NO_CONTENT);
    }
    expect(await send('203.0.113.10')).toBe(TOO_MANY_REQUESTS);
    expect(await send('203.0.113.11')).toBe(NO_CONTENT);
  });
});
