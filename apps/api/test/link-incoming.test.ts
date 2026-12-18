import type { LinkIncomingList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  type LinkTeam,
  linkTargetFixture,
} from './support/link-target-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let testDb: TestDatabase;
let auth: AuthApp;
let seeds: ReturnType<typeof linkTargetFixture>;
let mine: LinkTeam;
let other: LinkTeam;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  seeds = linkTargetFixture(testDb, auth);
  mine = await seeds.team();
  other = await seeds.team();
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

const SIBLING_KEY = 'SIDE';

describe('들어온 연결 (TR-3 · TR-5 · POL-13)', () => {
  it('가리키는 추적 연결의 출발 항목을 돌려주고, 지운 출발 항목은 deleted와 마지막 이름 · 코드로 남긴다', async () => {
    const row = await seeds.anchorRow(mine, {
      type: 'policy',
      kind: 'policy_row',
      label: '근거 정책',
    });
    const fr = await seeds.anchorRow(mine, {
      type: 'prd',
      kind: 'requirement',
      label: '공고 보관',
    });
    const gone = await seeds.anchorRow(mine, {
      type: 'prd',
      kind: 'requirement',
      label: '지운 요구사항',
      code: 'FR-09',
      deleted: true,
    });
    await seeds.traceLink(mine, fr.id, row.id);
    await seeds.traceLink(mine, gone.id, row.id);
    const policy = mine.documents.get('policy') ?? '';
    const prd = mine.documents.get('prd');
    const res = await seeds.call(mine, mine.member, '/incoming', {
      items: [{ documentId: policy, itemKey: row.itemKey }],
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as LinkIncomingList).items).toEqual([
      {
        target: { documentId: policy, itemKey: row.itemKey },
        source: {
          documentId: prd,
          documentKind: 'prd',
          itemKey: fr.itemKey,
          kind: 'requirement',
          label: '공고 보관',
          code: null,
          deleted: false,
        },
      },
      {
        target: { documentId: policy, itemKey: row.itemKey },
        source: {
          documentId: prd,
          documentKind: 'prd',
          itemKey: gone.itemKey,
          kind: 'requirement',
          label: '지운 요구사항',
          code: 'FR-09',
          deleted: true,
        },
      },
    ]);
  });

  it('다른 프로젝트 · 다른 팀에서 온 연결은 지운 출발 항목이어도 돌려주지 않는다', async () => {
    const row = await seeds.anchorRow(mine, {
      type: 'policy',
      kind: 'policy_row',
      label: '혼자 정책',
    });
    const side = await seeds.sibling(mine, SIBLING_KEY);
    for (const deleted of [false, true]) {
      const sideFr = await seeds.anchorRow(side, {
        type: 'prd',
        kind: 'requirement',
        label: '옆 프로젝트 FR',
        deleted,
      });
      await seeds.traceLink(mine, sideFr.id, row.id);
    }
    const foreign = await seeds.anchorRow(other, {
      type: 'policy',
      kind: 'policy_row',
      label: '남의 정책',
    });
    const foreignFr = await seeds.anchorRow(other, {
      type: 'prd',
      kind: 'requirement',
      label: '남의 FR',
      deleted: true,
    });
    await seeds.traceLink(other, foreignFr.id, foreign.id);
    const res = await seeds.call(mine, mine.member, '/incoming', {
      items: [
        { documentId: mine.documents.get('policy'), itemKey: row.itemKey },
        { documentId: other.documents.get('policy'), itemKey: foreign.itemKey },
      ],
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as LinkIncomingList).items).toEqual([]);
  });
});
