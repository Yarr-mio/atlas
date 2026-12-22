import { DevDocCategory } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { createDevDoc, freshProject } from './support/dev-doc-fixture.ts';
import {
  addedLink,
  addIssueLink,
  callIssues,
  createIssue,
  issueLinks,
} from './support/issue-fixture.ts';
import {
  BAD_REQUEST,
  NO_CONTENT,
  NOT_FOUND,
  PROJECT_KEY,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const PR_URL = 'https://github.com/Org/Atlas-Web/pull/42';
const GH_ISSUE_URL = 'https://github.com/org/atlas-web/issues/7';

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

/** 이 프로젝트 PRD 문서의 항목(anchor) 하나 */
async function planningItem(key: string, label: string) {
  const project = await tenant().project.findFirstOrThrow({
    where: { key },
    select: { id: true },
  });
  const document = await tenant().document.create({
    data: { workspaceId: f.workspaceId, projectId: project.id, type: 'prd' },
  });
  return tenant().anchor.create({
    data: {
      workspaceId: f.workspaceId,
      documentId: document.id,
      itemKey: randomUUID(),
      kind: 'requirement',
      label,
      code: 'FR-03',
      contentHash: 'hash',
    },
    select: { documentId: true, itemKey: true },
  });
}

describe('연결 추가 · 빼기(I-9)', () => {
  it('개발 문서 · 기획 항목 · PR · GitHub 이슈를 잇고, 같은 대상은 한 번만, 떼면 빠진다', async () => {
    const key = await freshProject(f, 'L');
    const issue = await createIssue(f, key, { title: '채팅 API 재연결' });
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/chat',
      category: DevDocCategory.enum.design,
      title: '채팅 API 설계',
    });
    const anchor = await planningItem(key, '채팅 재연결');

    const docLink = await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        {
          kind: 'dev_doc',
          devDocId: doc.id,
        },
      ),
    );
    const again = await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        {
          kind: 'dev_doc',
          devDocId: doc.id,
        },
      ),
    );
    expect(again.id).toBe(docLink.id);
    await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        { kind: 'planning', anchor },
      ),
    );
    await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        { kind: 'github', url: PR_URL },
      ),
    );
    await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        {
          kind: 'github',
          url: GH_ISSUE_URL,
        },
      ),
    );

    const all = await issueLinks(f, key, issue.number);
    expect(all).toMatchObject([
      { kind: 'dev_doc', title: '채팅 API 설계' },
      {
        kind: 'planning',
        deleted: false,
        target: { code: 'FR-03', label: '채팅 재연결', documentKind: 'prd' },
      },
      {
        kind: 'github_pr',
        title: 'org/atlas-web#42',
        url: 'https://github.com/org/atlas-web/pull/42',
      },
      { kind: 'github_issue', number: 7 },
    ]);
    expect(
      await tenant().issueLink.count({ where: { issueId: issue.id } }),
    ).toBe(4);

    const removed = await callIssues(
      f,
      key,
      `/${issue.number}/links/${docLink.id}`,
      {
        method: 'DELETE',
      },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect(
      (await issueLinks(f, key, issue.number)).map(({ kind }) => kind),
    ).toEqual(['planning', 'github_pr', 'github_issue']);
  });

  it('대상은 정확히 하나: GitHub 주소가 아니면 400, 다른 프로젝트 문서 · 없는 항목은 404', async () => {
    const key = await freshProject(f, 'V');
    const other = await freshProject(f, 'W');
    const issue = await createIssue(f, key, { title: '검증' });
    const foreign = await createDevDoc(f, other, {
      branchName: 'feat/x',
      category: DevDocCategory.enum.plan,
      title: '남의 문서',
    });

    const badUrl = await addIssueLink(
      f,
      { key: key, number: issue.number },
      {
        kind: 'github',
        url: 'https://example.com/pull/1',
      },
    );
    expect(badUrl.status).toBe(BAD_REQUEST);
    const twoTargets = await callIssues(f, key, `/${issue.number}/links`, {
      method: 'POST',
      body: { target: { kind: 'dev_doc' } },
    });
    expect(twoTargets.status).toBe(BAD_REQUEST);
    expect(
      (
        await addIssueLink(
          f,
          { key: key, number: issue.number },
          {
            kind: 'dev_doc',
            devDocId: foreign.id,
          },
        )
      ).status,
    ).toBe(NOT_FOUND);
    expect(
      (
        await addIssueLink(
          f,
          { key: key, number: issue.number },
          {
            kind: 'planning',
            anchor: { documentId: randomUUID(), itemKey: randomUUID() },
          },
        )
      ).status,
    ).toBe(NOT_FOUND);
  });

  it('지워진 대상은 삭제됨으로 보인다', async () => {
    const key = await freshProject(f, 'D');
    const issue = await createIssue(f, key, { title: '삭제 대상' });
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/gone',
      category: DevDocCategory.enum.plan,
      title: '지울 문서',
    });
    const anchor = await planningItem(key, '지울 항목');
    await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        {
          kind: 'dev_doc',
          devDocId: doc.id,
        },
      ),
    );
    await addedLink(
      await addIssueLink(
        f,
        { key: key, number: issue.number },
        { kind: 'planning', anchor },
      ),
    );

    await tenant().devDoc.update({
      where: { id: doc.id },
      data: { deletedAt: new Date() },
    });
    await tenant().anchor.updateMany({
      where: { itemKey: anchor.itemKey },
      data: { deleted: true },
    });

    expect(
      (await issueLinks(f, key, issue.number)).map(({ deleted }) => deleted),
    ).toEqual([true, true]);
  });
});

describe('다른 팀', () => {
  it('연결 · 역조회 · 타임라인 · 댓글은 다른 팀이면 404', async () => {
    const issue = await createIssue(f, PROJECT_KEY, { title: '팀 A 연결' });
    const cookie = f.otherTeamMember.cookie;
    for (const path of ['/links', '/timeline']) {
      expect(
        (
          await callIssues(f, PROJECT_KEY, `/${issue.number}${path}`, {
            cookie,
          })
        ).status,
      ).toBe(NOT_FOUND);
    }
    expect(
      (
        await addIssueLink(
          f,
          { key: PROJECT_KEY, number: issue.number },
          { kind: 'github', url: PR_URL },
          cookie,
        )
      ).status,
    ).toBe(NOT_FOUND);
    const comment = await callIssues(
      f,
      PROJECT_KEY,
      `/${issue.number}/comments`,
      {
        method: 'POST',
        body: { body: '남의 팀' },
        cookie,
      },
    );
    expect(comment.status).toBe(NOT_FOUND);
  });
});
