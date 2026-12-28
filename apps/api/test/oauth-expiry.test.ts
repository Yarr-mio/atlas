import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY_MS, HOUR_MS } from '@/common/time/durations.ts';
import { OAuthExpiry } from '@/modules/oauth/oauth-expiry.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createTeam,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const CREATED = 201;
const NOW = new Date('2026-12-28T00:00:00.000Z');
const LONG_EXPIRED = new Date(NOW.getTime() - 2 * DAY_MS);
const JUST_EXPIRED = new Date(NOW.getTime() - HOUR_MS);
const LIVE = new Date(NOW.getTime() + DAY_MS);

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'OAuth Expiry Team');
  member = await createMember(ctx, team, 'member');
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

const tenant = () => testDb.db.tenant(team.id);
const purge = () => auth.app.get(OAuthExpiry).purgeExpired(NOW);

async function addClient(
  kind: 'dcr' | 'cimd',
  expiresAt: Date | null,
): Promise<string> {
  const clientId = `${kind}_${randomUUID()}`;
  await testDb.db.global.oAuthClient.create({
    data: { clientId, kind, clientName: '앱', redirectUris: [], expiresAt },
  });
  return clientId;
}

async function addCode(expiresAt: Date): Promise<string> {
  const row = await tenant().oAuthAuthCode.create({
    data: {
      codeHash: randomUUID(),
      clientId: 'app',
      clientName: '앱',
      userId: member.id,
      workspaceId: team.id,
      scopes: ['read'],
      codeChallenge: 'challenge',
      resource: 'https://atlas.example/mcp',
      redirectUri: 'http://127.0.0.1/callback',
      expiresAt,
    },
  });
  return row.id;
}

async function addGrant(
  refreshExpiresAt: Date | null,
  grantType: 'oauth' | 'pat' = 'oauth',
): Promise<string> {
  const row = await tenant().agentGrant.create({
    data: {
      workspaceId: team.id,
      userId: member.id,
      grantType,
      name: '앱',
      tokenHash: randomUUID(),
      refreshHash: refreshExpiresAt ? randomUUID() : null,
      refreshFamilyId: refreshExpiresAt ? randomUUID() : null,
      refreshExpiresAt,
      scopes: ['read'],
      expiresAt: LONG_EXPIRED,
    },
  });
  return row.id;
}

/** 이 토큰으로 이슈에 진행 기록을 남긴 것처럼 만든다 */
async function leaveTrace(viaGrantId: string): Promise<void> {
  const res = await restRequest(
    auth,
    `/workspaces/${team.slug}/projects/ATLAS/issues`,
    member.cookie,
    { method: 'POST', body: JSON.stringify({ title: '이슈' }) },
  );
  expect(res.status).toBe(CREATED);
  const { id: issueId } = (await res.json()) as { id: string };
  await tenant().statusUpdate.create({
    data: {
      workspaceId: team.id,
      issueId,
      viaGrantId,
      kind: 'progress',
      summary: '진행',
    },
  });
}

describe('만료된 OAuth 행 정리', () => {
  it('만료된 지 하루가 지난 앱 등록만 지운다', async () => {
    const gone = [
      await addClient('dcr', LONG_EXPIRED),
      await addClient('cimd', LONG_EXPIRED),
    ];
    const kept = [
      await addClient('dcr', JUST_EXPIRED),
      await addClient('dcr', LIVE),
      await addClient('dcr', null),
    ];

    expect(await purge()).toMatchObject({ clients: gone.length });

    const rows = await testDb.db.global.oAuthClient.findMany({
      where: { clientId: { in: [...gone, ...kept] } },
      select: { clientId: true },
    });
    expect(rows.map((row) => row.clientId).sort()).toEqual([...kept].sort());
  });

  it('만료된 지 하루가 지난 인가 코드만 지운다', async () => {
    await addCode(LONG_EXPIRED);
    const kept = [await addCode(JUST_EXPIRED), await addCode(LIVE)];

    expect(await purge()).toMatchObject({ codes: 1 });

    const rows = await tenant().oAuthAuthCode.findMany({
      select: { id: true },
    });
    expect(rows.map((row) => row.id).sort()).toEqual([...kept].sort());
  });

  it('더는 이어 쓸 수 없는 OAuth 토큰을 지우되, 한 일이 남은 토큰과 PAT는 둔다', async () => {
    const unused = await addGrant(LONG_EXPIRED);
    const traced = await addGrant(LONG_EXPIRED);
    await leaveTrace(traced);
    const kept = [
      traced,
      await addGrant(JUST_EXPIRED),
      await addGrant(LIVE),
      await addGrant(null, 'pat'),
    ];

    expect(await purge()).toMatchObject({ grants: 1 });

    const rows = await tenant().agentGrant.findMany({ select: { id: true } });
    const ids = rows.map((row) => row.id);
    expect(ids).not.toContain(unused);
    expect(ids.sort()).toEqual([...kept].sort());
  });
});
