import { ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  callProject,
  freshProject,
  problemOf,
} from './support/dev-doc-fixture.ts';
import {
  callIssues,
  createIssue,
  listNumbers,
  readIssue,
} from './support/issue-fixture.ts';
import {
  BAD_REQUEST,
  CREATED,
  NO_CONTENT,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const ISSUE = 'issue';
const ROUNDS = 5;
/** 다섯 번 되풀이하는 동시 쓰기라 전체 테스트 부하에서 기본 5초를 넘길 수 있다 */
const ROUNDS_TIMEOUT_MS = 30_000;

let testDb: TestDatabase;
let auth: AuthApp;
let f: QaCaseFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  f = await startQaCaseFixture(testDb, auth);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

const tenant = () => testDb.db.tenant(f.workspaceId);

async function setParent(key: string, number: number, parentNumber: number) {
  const { version } = await readIssue(f, key, number);
  return callIssues(f, key, `/${number}`, {
    method: 'PATCH',
    body: { version, parentNumber },
  });
}

/** 상위의 상위가 있는 이슈 수(0이어야 한다) */
async function grandchildren(key: string): Promise<number> {
  return tenant().issue.count({
    where: { project: { key }, parent: { parentId: { not: null } } },
  });
}

describe('하위의 하위 막기(#307 리뷰)', () => {
  it('하위 T를 휴지통에 넣고 상위 I를 다른 이슈의 하위로 고친 뒤 T를 되살리면, T는 상위 없이 돌아온다', async () => {
    const key = await freshProject(f, 'H');
    const top = await createIssue(f, key, { title: '맨 위' });
    const parent = await createIssue(f, key, { title: 'I' });
    const child = await createIssue(f, key, {
      title: 'T',
      parentNumber: parent.number,
    });
    const trashed = await callProject(f, `${key}/trash`, f.member.cookie, {
      method: 'POST',
      body: { kind: ISSUE, targetId: child.id },
    });
    expect(trashed.status).toBe(CREATED);
    expect((await setParent(key, parent.number, top.number)).status).toBe(OK);

    const list = await callProject(f, `${key}/trash`, f.member.cookie);
    const { items } = (await list.json()) as {
      items: { id: string; targetId: string }[];
    };
    const itemId = items.find(({ targetId }) => targetId === child.id)?.id;
    const restored = await callProject(
      f,
      `${key}/trash/${itemId}/restore`,
      f.member.cookie,
      { method: 'POST' },
    );

    expect(restored.status).toBe(NO_CONTENT);
    expect((await readIssue(f, key, child.number)).parent).toBeNull();
    expect((await readIssue(f, key, parent.number)).parent?.number).toBe(
      top.number,
    );
    expect(await grandchildren(key)).toBe(0);
  });

  it(
    '두 이슈의 상위를 동시에 고쳐도(X → Y, Y → Z) 2단계가 되지 않는다',
    async () => {
      for (let round = 0; round < ROUNDS; round += 1) {
        const key = await freshProject(f, 'Q');
        const x = await createIssue(f, key, { title: 'X' });
        const y = await createIssue(f, key, { title: 'Y' });
        const z = await createIssue(f, key, { title: 'Z' });

        const results = await Promise.all([
          setParent(key, x.number, y.number),
          setParent(key, y.number, z.number),
        ]);

        const statuses = results.map(({ status }) => status).sort();
        expect(statuses).toEqual([OK, BAD_REQUEST].sort());
        const rejected = results.find(({ status }) => status === BAD_REQUEST);
        expect((await problemOf(rejected!, BAD_REQUEST)).code).toBe(
          ErrorCode.IssueParentInvalid,
        );
        expect(await grandchildren(key)).toBe(0);
      }
    },
    ROUNDS_TIMEOUT_MS,
  );
});

describe('상위 후보(#307 리뷰)', () => {
  it('topLevel=true는 상위가 휴지통에 있는 하위 이슈도 뺀다', async () => {
    const key = await freshProject(f, 'K');
    const parent = await createIssue(f, key, { title: '휴지통 갈 상위' });
    const child = await createIssue(f, key, {
      title: '하위',
      parentNumber: parent.number,
    });
    const free = await createIssue(f, key, { title: '상위 없음' });
    await callProject(f, `${key}/trash`, f.member.cookie, {
      method: 'POST',
      body: { kind: ISSUE, targetId: parent.id },
    });

    expect((await readIssue(f, key, child.number)).parent).toBeNull();
    expect(await listNumbers(f, key, '?topLevel=true')).toEqual([free.number]);
  });
});
