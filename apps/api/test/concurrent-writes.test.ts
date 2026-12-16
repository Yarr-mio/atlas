import {
  ErrorCode,
  type OAuthProvider,
  SseEntity,
  SseOp,
} from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { type AuthApp, cookiesOf, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import { oauthFlow } from './support/oauth-flow.ts';
import {
  addMember,
  type SignedInUser,
  signedInUser,
} from './support/signed-in-user.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import {
  profile,
  tokenOf,
  WorkspaceFixture,
} from './support/workspace-fixture.ts';

const WS = 'race-team';
const RACERS = 10;
const ROUNDS = 3;
const CREATED = 201;
const OK = 200;
const NO_CONTENT = 204;
const NOT_FOUND = 404;
const CONFLICT = 409;
const RACING_PROVIDERS: readonly OAuthProvider[] = ['google', 'github'];

let testDb: TestDatabase;
let auth: AuthApp;
let t: WorkspaceFixture;
let member: SignedInUser;

interface Outcome {
  status: number;
  code?: string;
  detail?: string;
}

async function outcomeOf(response: Response): Promise<Outcome> {
  const text = await response.text();
  const body = (text ? JSON.parse(text) : {}) as Partial<Outcome>;
  return { status: response.status, code: body.code, detail: body.detail };
}

/** 같은 요청을 동시에 보낸다 */
function race(send: () => Promise<Response>, count = RACERS) {
  return Promise.all(
    Array.from({ length: count }, async () => outcomeOf(await send())),
  );
}

/** 하나만 성공하고 나머지는 먼저 검사할 때와 같은 오류(500 아님) */
function expectOneWinner(
  outcomes: readonly Outcome[],
  success: number,
  sequential: Outcome,
): void {
  expect(outcomes.map((o) => o.status).sort()).toEqual(
    [
      success,
      ...Array<number>(outcomes.length - 1).fill(sequential.status),
    ].sort(),
  );
  for (const lost of outcomes.filter((o) => o.status !== success)) {
    expect(lost).toEqual(sequential);
  }
}

function api(path: string, cookie: string, method = 'GET', body?: unknown) {
  return jsonRequest(`${auth.baseUrl}${path}`, cookie, { method, body });
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  t = new WorkspaceFixture(testDb, auth, WS);
  await t.createOwnerTeam();
  member = await signedInUser(testDb, auth);
  await addMember(testDb, await workspaceId(WS), member.id);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

async function workspaceId(slug: string): Promise<string> {
  const row = await testDb.prisma.workspace.findUniqueOrThrow({
    where: { slug },
  });
  return row.id;
}

describe('검사 뒤 넣기 경합 → 먼저 검사할 때와 같은 409 (리뷰 #6)', () => {
  it('팀 주소', async () => {
    const slug = `team-${randomUUID().slice(0, 8)}`;
    const create = () =>
      api('/workspaces', member.cookie, 'POST', { name: '경합 팀', slug });
    const outcomes = await race(create);
    const sequential = await outcomeOf(await create());
    expect(sequential).toMatchObject({
      status: CONFLICT,
      code: ErrorCode.WorkspaceSlugTaken,
    });
    expectOneWinner(outcomes, CREATED, sequential);
  });

  it('프로젝트 키', async () => {
    const key = `R${randomUUID().replace(/\D/g, '').slice(0, 5)}`;
    const create = () =>
      api(`/workspaces/${WS}/projects`, member.cookie, 'POST', {
        name: '경합',
        key,
      });
    const outcomes = await race(create);
    const sequential = await outcomeOf(await create());
    expect(sequential).toMatchObject({
      status: CONFLICT,
      code: ErrorCode.ProjectKeyTaken,
    });
    expectOneWinner(outcomes, CREATED, sequential);
  });

  it('계정 이메일 바꾸기', async () => {
    const email = `${randomUUID()}@example.com`;
    const users = await Promise.all(
      Array.from({ length: RACERS }, async () => {
        const user = await signedInUser(testDb, auth);
        await testDb.prisma.authIdentity.create({
          data: {
            userId: user.id,
            provider: 'github',
            providerUserId: randomUUID(),
            email,
            emailVerified: true,
          },
        });
        return user;
      }),
    );
    const change = (cookie: string) =>
      api('/me', cookie, 'PATCH', { email: email.toUpperCase() });
    const outcomes = await Promise.all(
      users.map(async ({ cookie }) => outcomeOf(await change(cookie))),
    );
    const winner = users[outcomes.findIndex((o) => o.status === OK)];
    const loser = users.find((user) => user !== winner);
    const sequential = await outcomeOf(await change(loser?.cookie ?? ''));
    expect(sequential).toMatchObject({
      status: CONFLICT,
      code: ErrorCode.AuthEmailTaken,
    });
    expectOneWinner(outcomes, OK, sequential);
  });

  it('가입 이메일: 다른 제공자로 동시에 가입하면 하나만 가입하고 나머지는 email_taken 안내', async () => {
    const { url } = await t.createLink();
    const invite = tokenOf(url);
    for (let round = 0; round < ROUNDS; round += 1) {
      const email = `${randomUUID()}@example.com`;
      const responses = await Promise.all(
        RACING_PROVIDERS.map((provider) =>
          t.signInWith(provider, profile(email), invite),
        ),
      );
      const sessions = responses.filter((res) =>
        cookiesOf(res).get(AuthCookie.Session),
      );
      expect(sessions).toHaveLength(1);
      const rejected = responses.find((res) => !sessions.includes(res));
      expect(rejected?.status).toBe(302);
      expect(await t.notice(rejected ?? new Response())).toMatchObject({
        notice: { reason: 'email_taken', email },
      });
      expect(await t.userCount(email)).toBe(1);
    }
  });

  it('로그인 수단 연결: 같은 수단을 두 계정이 동시에 연결하면 하나만 연결된다', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const who = profile(`${randomUUID()}@example.com`);
      const users = await Promise.all(
        RACING_PROVIDERS.map(() => signedInUser(testDb, auth)),
      );
      const responses = await Promise.all(
        users.map(({ session }) =>
          oauthFlow(auth, 'github', who, {
            mode: 'link',
            session,
          }),
        ),
      );
      const locations = responses.map((res) => res.headers.get('location'));
      expect(
        locations.filter((l) => l?.endsWith('error=identity_taken')),
      ).toHaveLength(1);
      expect(locations.filter((l) => l?.endsWith('tab=login'))).toHaveLength(1);
      expect(
        await testDb.prisma.authIdentity.count({
          where: { provider: 'github', providerUserId: who.providerUserId },
        }),
      ).toBe(1);
    }
  });
});

describe('로그인 수단 동시 끊기 (리뷰 #7)', () => {
  it('남은 두 수단을 동시에 끊어도 하나는 남는다', async () => {
    for (let round = 0; round < ROUNDS; round += 1) {
      const user = await signedInUser(testDb, auth);
      const identities = await Promise.all(
        RACING_PROVIDERS.map((provider) =>
          testDb.prisma.authIdentity.create({
            data: {
              userId: user.id,
              provider,
              providerUserId: randomUUID(),
              email: `${randomUUID()}@example.com`,
              emailVerified: true,
            },
          }),
        ),
      );
      const outcomes = await Promise.all(
        identities.map(async ({ id }) =>
          outcomeOf(await api(`/me/identities/${id}`, user.cookie, 'DELETE')),
        ),
      );
      expect(outcomes.map((o) => o.status).sort()).toEqual([
        NO_CONTENT,
        CONFLICT,
      ]);
      expect(outcomes.find((o) => o.status === CONFLICT)?.code).toBe(
        ErrorCode.AuthLastIdentity,
      );
      expect(
        await testDb.prisma.authIdentity.count({ where: { userId: user.id } }),
      ).toBe(1);
    }
  });
});

describe('프로젝트 동시 삭제 (리뷰 #13)', () => {
  it('하나만 지우고 삭제 이벤트는 한 번만 나간다', async () => {
    const key = `D${randomUUID().replace(/\D/g, '').slice(0, 5)}`;
    const created = await api(
      `/workspaces/${WS}/projects`,
      member.cookie,
      'POST',
      {
        name: '지울 것',
        key,
      },
    );
    expect(created.status).toBe(CREATED);
    const { id } = (await created.json()) as { id: string };
    const publish = vi.spyOn(auth.app.get(RealtimeBus), 'publish');

    const outcomes = await race(() =>
      api(`/workspaces/${WS}/projects/${key}`, member.cookie, 'DELETE'),
    );

    expect(outcomes.filter((o) => o.status === NO_CONTENT)).toHaveLength(1);
    expect(outcomes.filter((o) => o.status === NOT_FOUND)).toHaveLength(
      RACERS - 1,
    );
    const deletions = publish.mock.calls
      .flatMap(([, ...changes]) => changes)
      .filter(
        (change) =>
          change.entity === SseEntity.enum.project &&
          change.op === SseOp.enum.deleted &&
          change.id === id,
      );
    expect(deletions).toHaveLength(1);
    publish.mockRestore();
  });
});
