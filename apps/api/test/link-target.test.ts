import type { LinkTargetList } from '@polaris/schema';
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

const anchor: ReturnType<typeof linkTargetFixture>['anchor'] = (...args) =>
  seeds.anchor(...args);
const call: ReturnType<typeof linkTargetFixture>['call'] = (...args) =>
  seeds.call(...args);

async function labels(query: string, owner = mine): Promise<string[]> {
  const res = await call(owner, owner.member, query);
  expect(res.status).toBe(200);
  const list = (await res.json()) as LinkTargetList;
  return list.items.map((item) => item.label);
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  seeds = linkTargetFixture(testDb, auth);
  mine = await seeds.team();
  other = await seeds.team();
  await anchor(mine, {
    type: 'prd',
    kind: 'requirement',
    label: '공고 저장',
    code: 'FR-01',
  });
  await anchor(mine, { type: 'prd', kind: 'section', label: '1. 개요' });
  await anchor(mine, {
    type: 'policy',
    kind: 'policy_row',
    label: '회원 보관',
    code: 'REQ-SV-011',
  });
  await anchor(mine, {
    type: 'policy',
    kind: 'policy_row',
    label: '지운 정책',
    code: 'REQ-SV-012',
    deleted: true,
  });
  await anchor(mine, {
    type: 'screens',
    kind: 'screen',
    label: '공고 상세',
    code: 'SCR-012',
  });
  await anchor(mine, {
    type: 'screens',
    kind: 'screen_element',
    label: '공고 저장 버튼',
  });
  await anchor(mine, {
    type: 'screens',
    kind: 'description_pin',
    label: '저장 선택',
  });
  await anchor(other, {
    type: 'policy',
    kind: 'policy_row',
    label: '남의 팀 저장 정책',
    code: 'REQ-SV-011',
  });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('연결 후보 찾기 (TR-1)', () => {
  it('유형 없이 찾으면 같은 프로젝트의 살아 있는 항목만, 절(section)은 빼고 보인다', async () => {
    expect((await labels('')).sort()).toEqual(
      [
        '공고 저장',
        '회원 보관',
        '공고 상세',
        '공고 저장 버튼',
        '저장 선택',
      ].sort(),
    );
  });

  it('유형으로 거르고, 이름이나 코드의 일부(대소문자 무시)로 찾는다', async () => {
    expect(await labels('?kind=screen_element')).toEqual(['공고 저장 버튼']);
    expect(await labels('?kind=description_pin')).toEqual(['저장 선택']);
    expect((await labels('?q=저장')).sort()).toEqual(
      ['공고 저장', '공고 저장 버튼', '저장 선택'].sort(),
    );
    expect(await labels('?q=req-sv')).toEqual(['회원 보관']);
    expect(await labels('?kind=requirement&q=fr-0')).toEqual(['공고 저장']);
  });

  it('후보에는 문서 종류 · 항목 키 · 코드가 함께 온다', async () => {
    const res = await call(mine, mine.member, '?kind=screen');
    expect(((await res.json()) as LinkTargetList).items).toEqual([
      expect.objectContaining({
        documentId: mine.documents.get('screens'),
        documentKind: 'screens',
        kind: 'screen',
        label: '공고 상세',
        code: 'SCR-012',
        deleted: false,
      }),
    ]);
  });

  it('다른 팀의 항목은 같은 프로젝트 키 · 코드여도 보이지 않는다(테넌트 범위)', async () => {
    expect(await labels('?q=REQ-SV-011')).toEqual(['회원 보관']);
    expect(await labels('?q=REQ-SV-011', other)).toEqual(['남의 팀 저장 정책']);
  });

  it('팀원이 아니면 404, 모르는 유형은 400', async () => {
    const res = await call(other, mine.member);
    expect(res.status).toBe(404);
    expect((await call(mine, mine.member, '?kind=dev_document')).status).toBe(
      400,
    );
  });
});

describe('연결 대상 확인 (TR-5)', () => {
  it('지운 항목도 마지막 이름 · 코드와 deleted로 돌려주고, 다른 팀 항목은 빠진다', async () => {
    const policy = mine.documents.get('policy') ?? '';
    const gone = await anchor(mine, {
      type: 'policy',
      kind: 'policy_row',
      label: '옛 정책',
      code: 'P-9',
      deleted: true,
    });
    const foreign = await anchor(other, {
      type: 'policy',
      kind: 'policy_row',
      label: '남의 정책',
    });
    const res = await call(mine, mine.member, '/lookup', {
      items: [
        { documentId: policy, itemKey: gone },
        { documentId: other.documents.get('policy'), itemKey: foreign },
      ],
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as LinkTargetList).items).toEqual([
      {
        documentId: policy,
        documentKind: 'policy',
        itemKey: gone,
        kind: 'policy_row',
        label: '옛 정책',
        code: 'P-9',
        deleted: true,
      },
    ]);
  });
});
