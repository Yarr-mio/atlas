import {
  DevDocCategory,
  IssueLinkKind,
  type LinkedIssueList,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  addRepository,
  callProject,
  createBranch,
  createDevDoc,
  freshProject,
} from './support/dev-doc-fixture.ts';
import {
  addedLink,
  addIssueLink,
  callIssues,
  createIssue,
  issueLinks,
} from './support/issue-fixture.ts';
import {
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

describe('브랜치 폴더 자동 연결(I-6)', () => {
  it('이름에 키가 든 브랜치 폴더는 두 레포 모두 잇는다: 이슈가 먼저든 폴더가 먼저든', async () => {
    const key = await freshProject(f, 'B');
    const fe = await addRepository(f, key, {
      fullName: 'org/web',
      alias: 'FE',
    });
    const be = await addRepository(f, key, {
      fullName: 'org/api',
      alias: 'BE',
    });
    const early = await createBranch(f, key, {
      name: `feat/${key}-1-chat`,
      repositoryId: fe.id,
    });
    const issue = await createIssue(f, key, { title: '자동 연결' });
    expect(issue.number).toBe(1);
    const later = await createBranch(f, key, {
      name: `fix/${key.toLowerCase()}-1-ws`,
      repositoryId: be.id,
    });
    await createBranch(f, key, {
      name: `feat/${key}-10-other`,
      repositoryId: be.id,
    });

    const branches = (await issueLinks(f, key, issue.number)).filter(
      (link) => link.kind === IssueLinkKind.enum.branch,
    );
    expect(branches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: early.id, repository: 'FE', auto: true }),
        expect.objectContaining({ id: later.id, repository: 'BE', auto: true }),
      ]),
    );
    expect(branches).toHaveLength(2);
  });

  it('키가 없는 폴더도 직접 잇고 뗄 수 있다', async () => {
    const key = await freshProject(f, 'M');
    const issue = await createIssue(f, key, { title: '직접 연결' });
    const branch = await createBranch(f, key, { name: 'feat/21-chat-api' });

    const link = await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        {
          kind: 'branch',
          devBranchId: branch.id,
        },
      ),
    );
    expect(link).toMatchObject({ kind: 'branch', id: branch.id, auto: false });
    const removed = await callIssues(
      f,
      key,
      `/${issue.number}/links/${branch.id}`,
      {
        method: 'DELETE',
      },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect(await issueLinks(f, key, issue.number)).toEqual([]);
  });
});

describe('역조회: 개발 문서의 이슈 줄', () => {
  it('문서를 직접 이은 이슈와 문서의 브랜치 폴더를 이은 이슈가 보이고, 휴지통 이슈는 빠진다', async () => {
    const key = await freshProject(f, 'R');
    const direct = await createIssue(f, key, { title: '직접' });
    const viaBranch = await createIssue(f, key, { title: '폴더' });
    const trashed = await createIssue(f, key, { title: '휴지통' });
    const doc = await createDevDoc(f, key, {
      branchName: `feat/${key}-${viaBranch.number}-x`,
      category: DevDocCategory.enum.plan,
      title: '계획',
    });
    await addedLink(
      await addIssueLink(
        f,
        { key: key, number: direct.number },
        {
          kind: 'dev_doc',
          devDocId: doc.id,
        },
      ),
    );
    await addedLink(
      await addIssueLink(
        f,
        { key: key, number: trashed.number },
        {
          kind: 'dev_doc',
          devDocId: doc.id,
        },
      ),
    );
    await tenant().issue.update({
      where: { id: trashed.id },
      data: { deletedAt: new Date() },
    });

    const response = await callProject(
      f,
      `${key}/dev-docs/${doc.id}/issues`,
      f.member.cookie,
    );
    expect(response.status).toBe(OK);
    const body = (await response.json()) as LinkedIssueList;
    expect(body.items.map(({ key: issueKey }) => issueKey)).toEqual([
      direct.key,
      viaBranch.key,
    ]);
  });
});
