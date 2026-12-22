import {
  type InboxList,
  InboxKind,
  InboxTargetType,
  StatusUpdateKind,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { callProject, freshProject } from './support/dev-doc-fixture.ts';
import {
  boardColumn,
  callIssues,
  createIssue,
  listNumbers,
  readIssue,
} from './support/issue-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  CREATED,
  NOT_FOUND,
  OK,
  PROJECT_KEY,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const NO_CONTENT = 204;
const ISSUE = 'issue';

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

async function trash(
  key: string,
  targetId: string,
  cookie = f.member.cookie,
): Promise<Response> {
  return callProject(f, `${key}/trash`, cookie, {
    method: 'POST',
    body: { kind: ISSUE, targetId },
  });
}

async function trashItemId(key: string, targetId: string): Promise<string> {
  const response = await callProject(f, `${key}/trash`, f.member.cookie);
  const body = (await response.json()) as {
    items: { id: string; targetId: string }[];
  };
  const item = body.items.find((entry) => entry.targetId === targetId);
  if (!item) {
    throw new Error(`휴지통에 ${targetId} 없음`);
  }
  return item.id;
}

describe('이슈 휴지통', () => {
  it('옮기면 목록 · 보드 · 상세에서 빠지고 하위는 상위 연결만 끊긴 것처럼, 되살리면 다시 이어진다', async () => {
    const key = await freshProject(f, 'T');
    const parent = await createIssue(f, key, { title: '상위' });
    const child = await createIssue(f, key, {
      title: '하위',
      parentNumber: parent.number,
    });

    const moved = await trash(key, parent.id);
    expect(moved.status).toBe(CREATED);
    expect(((await moved.json()) as { label: string }).label).toBe(
      `${parent.key} 상위`,
    );
    expect(await listNumbers(f, key)).toEqual([child.number]);
    expect(await boardColumn(f, key, 'todo')).toEqual([child.number]);
    expect((await callIssues(f, key, `/${parent.number}`)).status).toBe(
      NOT_FOUND,
    );
    expect((await readIssue(f, key, child.number)).parent).toBeNull();

    const restored = await callProject(
      f,
      `${key}/trash/${await trashItemId(key, parent.id)}/restore`,
      f.member.cookie,
      { method: 'POST' },
    );
    expect(restored.status).toBe(NO_CONTENT);
    expect((await readIssue(f, key, child.number)).parent?.number).toBe(
      parent.number,
    );
    expect((await listNumbers(f, key, '?sort=number')).sort()).toEqual(
      [parent.number, child.number].sort(),
    );
  });

  it('완전 삭제하면 이슈 행이 없어지고 하위는 상위 없이 남는다', async () => {
    const key = await freshProject(f, 'P');
    const parent = await createIssue(f, key, { title: '지울 상위' });
    const child = await createIssue(f, key, {
      title: '남을 하위',
      parentNumber: parent.number,
    });
    await trash(key, parent.id);

    const purged = await callProject(
      f,
      `${key}/trash/${await trashItemId(key, parent.id)}`,
      f.owner.cookie,
      { method: 'DELETE' },
    );

    expect(purged.status).toBe(NO_CONTENT);
    expect(await tenant().issue.count({ where: { id: parent.id } })).toBe(0);
    const left = await tenant().issue.findUniqueOrThrow({
      where: { id: child.id },
      select: { parentId: true },
    });
    expect(left.parentId).toBeNull();
  });

  it('다른 팀 사람은 이 팀 이슈를 휴지통에 넣을 수 없다(404)', async () => {
    const issue = await createIssue(f, PROJECT_KEY, { title: '팀 A 휴지통' });
    const response = await trash(
      PROJECT_KEY,
      issue.id,
      f.otherTeamMember.cookie,
    );
    expect(response.status).toBe(NOT_FOUND);
    expect((await readIssue(f, PROJECT_KEY, issue.number)).title).toBe(
      '팀 A 휴지통',
    );
  });
});

describe('받은함 이슈 항목(W13 종류)', () => {
  async function inbox(): Promise<InboxList> {
    const response = await jsonRequest(
      `${auth.baseUrl}/workspaces/${f.ws}/inbox?tab=open`,
      f.member.cookie,
    );
    expect(response.status).toBe(OK);
    return (await response.json()) as InboxList;
  }

  it('담당 지정 · 인계 행이 있어도 목록이 열리고, 이슈가 휴지통이면 deleted로 보인다', async () => {
    const key = await freshProject(f, 'I');
    const issue = await createIssue(f, key, { title: '받은함 이슈' });
    const update = await tenant().statusUpdate.create({
      data: {
        workspaceId: f.workspaceId,
        issueId: issue.id,
        actorUserId: f.teammate.id,
        kind: StatusUpdateKind.enum.handoff,
        summary: '재연결 처리 넘김',
      },
    });
    await tenant().inboxItem.createMany({
      data: [
        {
          workspaceId: f.workspaceId,
          recipientId: f.member.id,
          kind: InboxKind.enum.issue_assigned,
          actorId: f.teammate.id,
          issueId: issue.id,
        },
        {
          workspaceId: f.workspaceId,
          recipientId: f.member.id,
          kind: InboxKind.enum.issue_handoff,
          actorId: f.teammate.id,
          statusUpdateId: update.id,
        },
      ],
    });

    const targets = (await inbox()).items
      .map(({ target }) => target)
      .filter((target) => target.type === InboxTargetType.Issue);
    expect(targets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          issueKey: issue.key,
          issueNumber: issue.number,
          title: '받은함 이슈',
          summary: null,
          deleted: false,
        }),
        expect.objectContaining({
          issueKey: issue.key,
          summary: '재연결 처리 넘김',
        }),
      ]),
    );

    await trash(key, issue.id);
    const afterTrash = (await inbox()).items
      .map(({ target }) => target)
      .filter((target) => target.type === InboxTargetType.Issue);
    expect(afterTrash.length).toBeGreaterThanOrEqual(2);
    expect(afterTrash.every((target) => target.deleted)).toBe(true);
  });
});
