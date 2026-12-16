import {
  GenericContainer,
  type StartedTestContainer,
  Wait,
} from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ALLOWED_EMAIL,
  APP_ORIGIN,
  type AuthApp,
  cookieHeader,
  cookiesOf,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { SESSION } from './support/workspace-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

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
let ownerSession = '';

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

/** 그 주소로 온 가장 최근 메일의 제목 · 본문 */
async function latestMail(
  email: string,
): Promise<{ subject: string; text: string }> {
  const search = (await (
    await fetch(
      `${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    )
  ).json()) as MailpitSearch;
  const [message] = search.messages;
  const body = (await (
    await fetch(`${mailpitUrl}/api/v1/message/${message?.ID}`)
  ).json()) as { Text: string };
  return { subject: message?.Subject ?? '', text: body.Text };
}

async function codeInMailbox(email: string): Promise<string> {
  const mail = await latestMail(email);
  expect(mail.subject).toMatch(/^Polaris Atlas 로그인 인증번호 \d{6}$/);
  const code = /인증번호: (\d{6})/.exec(mail.text)?.[1];
  expect(code).toBeDefined();
  return code ?? '';
}

describe('메일 발송 모듈 → Mailpit (AC-9 · F19)', () => {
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
    ownerSession = cookiesOf(verified).get(SESSION) ?? '';
  });

  it('팀 설정에서 보낸 초대가 Mailpit에 오고, 메일 속 링크로 초대 수락(A03)을 연다 (F19)', async () => {
    const headers = {
      'content-type': 'application/json',
      cookie: cookieHeader({ [SESSION]: ownerSession }),
    };
    const team = await fetch(`${auth.baseUrl}/workspaces`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Acme 팀', slug: 'acme' }),
    });
    expect(team.status).toBe(201);
    const invitee = 'jieun@example.com';
    const invited = await fetch(`${auth.baseUrl}/workspaces/acme/invites`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ emails: [invitee], role: 'member' }),
    });
    expect(invited.status).toBe(204);

    const mail = await latestMail(invitee);
    expect(mail.subject).toMatch(/Acme 팀에 초대했습니다$/);
    const token = new RegExp(`${APP_ORIGIN}/invite/(\\S+)`).exec(
      mail.text,
    )?.[1];
    expect(token).toBeDefined();
    const held = await fetch(`${auth.baseUrl}/invites/hold`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    expect(held.status).toBe(201);
    expect(await held.json()).toMatchObject({
      workspaceName: 'Acme 팀',
      email: invitee,
    });
  });
});
