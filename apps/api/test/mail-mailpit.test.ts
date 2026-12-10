import {
  GenericContainer,
  type StartedTestContainer,
  Wait,
} from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ALLOWED_EMAIL,
  type AuthApp,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
/** docker-compose.yml과 같은 버전 */
const MAILPIT_IMAGE = 'axllent/mailpit:v1.34.1';
const MAILPIT_HTTP_PORT = 8025;

interface MailpitSearch {
  messages: { ID: string; Subject: string; To: { Address: string }[] }[];
}

let testDb: TestDatabase;
let mailpit: StartedTestContainer;
let mailpitUrl: string;
let auth: AuthApp;

beforeAll(async () => {
  [testDb, mailpit] = await Promise.all([
    startTestDatabase(),
    new GenericContainer(MAILPIT_IMAGE)
      .withExposedPorts(MAILPIT_HTTP_PORT)
      .withWaitStrategy(Wait.forHttp('/livez', MAILPIT_HTTP_PORT))
      .start(),
  ]);
  mailpitUrl = `http://${mailpit.getHost()}:${mailpit.getMappedPort(MAILPIT_HTTP_PORT)}`;
  vi.stubEnv('MAIL_TRANSPORT', 'mailpit');
  vi.stubEnv('MAILPIT_URL', mailpitUrl);
  auth = await startAuthApp(testDb.databaseUrl, { realMailer: true });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await Promise.all([testDb.stop(), mailpit.stop()]);
});

async function codeInMailbox(email: string): Promise<string> {
  const search = (await (
    await fetch(
      `${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    )
  ).json()) as MailpitSearch;
  const [message] = search.messages;
  expect(message?.Subject).toMatch(/^Polaris Atlas 로그인 인증번호 \d{6}$/);
  const body = (await (
    await fetch(`${mailpitUrl}/api/v1/message/${message?.ID}`)
  ).json()) as { Text: string };
  const code = /인증번호: (\d{6})/.exec(body.Text)?.[1];
  expect(code).toBeDefined();
  return code ?? '';
}

describe('메일 발송 모듈 → Mailpit (AC-9)', () => {
  it('API로 보낸 인증번호가 Mailpit 받은 편지함에 실제로 오고, 그 번호로 로그인된다', async () => {
    const sent = await fetch(`${auth.baseUrl}/auth/email/code`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: ALLOWED_EMAIL }),
    });
    expect(sent.status).toBe(204);
    const code = await codeInMailbox(ALLOWED_EMAIL);
    const verified = await fetch(`${auth.baseUrl}/auth/email/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: ALLOWED_EMAIL, code }),
    });
    expect(await verified.json()).toEqual({ redirectTo: '/w/new' });
  });
});
