import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import {
  ALLOWED_EMAIL,
  type AuthApp,
  cookiesOf,
  startAuthApp,
} from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import { untilLockWaiters } from './support/lock-wait.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const MAX_ATTEMPTS = 5;
/** 마지막 기회와 겹쳐 보내는 맞는 번호 요청 수 */
const LATE_GUESSES = 3;
const ZEROS = '000000';
const ONES = '111111';

let testDb: TestDatabase;
let auth: AuthApp;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

const post = (path: string, body: unknown) =>
  jsonRequest(`${auth.baseUrl}${path}`, '', { method: 'POST', body });
const verify = (code: string) =>
  post('/auth/email/verify', { email: ALLOWED_EMAIL, code });

describe('인증번호 동시 확인 (AC-9)', () => {
  it('5번째가 틀리면 겹쳐 온 맞는 번호도 거부한다', async () => {
    expect(
      (await post('/auth/email/code', { email: ALLOWED_EMAIL })).status,
    ).toBe(204);
    const code = auth.mailer.lastCodeTo(ALLOWED_EMAIL);
    const wrong = code === ZEROS ? ONES : ZEROS;
    for (let i = 1; i < MAX_ATTEMPTS; i += 1) {
      await verify(wrong);
    }
    const { id, attempts } =
      await testDb.prisma.emailLoginCode.findFirstOrThrow({
        where: { email: ALLOWED_EMAIL },
      });
    expect(attempts).toBe(MAX_ATTEMPTS - 1);

    // 모두 한 번 남았다고 읽고 번호 행 잠금 앞에 선다. 먼저 선 틀린 번호가 마지막 기회를 쓴다
    const { verifying } = await testDb.prisma.$transaction(async (tx) => {
      await tx.emailLoginCode.update({ where: { id }, data: { attempts } });
      const last = verify(wrong);
      await untilLockWaiters(testDb, 1);
      const late = Array.from({ length: LATE_GUESSES }, () => verify(code));
      await untilLockWaiters(testDb, 1 + LATE_GUESSES);
      return { verifying: [last, ...late] };
    });

    for (const response of await Promise.all(verifying)) {
      expect(await response.json()).toMatchObject({
        code: 'auth.code_expired',
      });
      expect(cookiesOf(response).get(AuthCookie.Session)).toBeFalsy();
    }
    expect(
      await testDb.prisma.emailLoginCode.findUniqueOrThrow({ where: { id } }),
    ).toMatchObject({ attempts: MAX_ATTEMPTS, consumedAt: null });
  });
});
