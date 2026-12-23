import {
  DevDocCategory,
  ErrorCode,
  type IssueTimeline,
  IssueTimelineEntryType,
  type PostStatusUpdateResult,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  callProject,
  createDevDoc,
  freshProject,
  problemOf,
} from './support/dev-doc-fixture.ts';
import { callIssues, createIssue } from './support/issue-fixture.ts';
import {
  BAD_REQUEST,
  CREATED,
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

const newDoc = (key: string, title: string) =>
  createDevDoc(f, key, {
    branchName: 'feat/chat',
    category: DevDocCategory.enum.design,
    title,
  });

const handOff = (key: string, number: number, links: unknown[]) =>
  callIssues(f, key, `/${number}/updates`, {
    method: 'POST',
    body: { kind: 'handoff', next: '이어서', links },
  });

/** 타임라인 진행 기록들의 관련 문서 */
async function timelineLinks(key: string, number: number) {
  const response = await callIssues(f, key, `/${number}/timeline`);
  expect(response.status).toBe(OK);
  const { items } = (await response.json()) as IssueTimeline;
  return items.flatMap((entry) =>
    entry.type === IssueTimelineEntryType.StatusUpdate ? [entry.links] : [],
  );
}

describe('진행 기록의 관련 문서(status_update.links)', () => {
  it('문서 id로 저장하고 지금 이름으로 읽는다: 이름을 바꾸면 새 이름, 휴지통이면 이름 없음', async () => {
    const key = await freshProject(f, 'D');
    const issue = await createIssue(f, key, { title: '인계' });
    const design = await newDoc(key, '채팅 API 설계');
    const plan = await newDoc(key, '재연결 계획');
    const response = await handOff(key, issue.number, [
      design.id.toUpperCase(),
      plan.id,
      design.id,
    ]);
    expect(response.status).toBe(CREATED);
    const { update } = (await response.json()) as PostStatusUpdateResult;
    expect(update.links).toEqual([
      { kind: 'dev_doc', devDocId: design.id, title: '채팅 API 설계' },
      { kind: 'dev_doc', devDocId: plan.id, title: '재연결 계획' },
    ]);
    const { links } = await tenant().statusUpdate.findUniqueOrThrow({
      where: { id: update.id },
      select: { links: true },
    });
    expect(links).toEqual([design.id, plan.id]);

    const renamed = await callProject(
      f,
      `${key}/dev-docs/${design.id}`,
      f.member.cookie,
      { method: 'PATCH', body: { title: '채팅 소켓 설계' } },
    );
    expect(renamed.status).toBe(OK);
    const trashed = await callProject(f, `${key}/trash`, f.member.cookie, {
      method: 'POST',
      body: { kind: 'dev_document', targetId: plan.id },
    });
    expect(trashed.status).toBe(CREATED);
    expect(await timelineLinks(key, issue.number)).toEqual([
      [
        { kind: 'dev_doc', devDocId: design.id, title: '채팅 소켓 설계' },
        { kind: 'dev_doc', devDocId: plan.id, title: null },
      ],
    ]);
  });

  it('다른 팀 · 다른 프로젝트 · 휴지통 · 없는 문서와 글은 400이고 기록을 남기지 않는다', async () => {
    const key = await freshProject(f, 'R');
    const issue = await createIssue(f, key, { title: '거부' });
    const mine = await newDoc(key, '내 문서');
    const otherKey = await freshProject(f, 'S');
    const otherProject = await newDoc(otherKey, '다른 프로젝트 문서');
    const otherTeam = await createDevDoc(
      { ...f, ws: f.otherWs },
      PROJECT_KEY,
      {
        branchName: 'feat/chat',
        category: DevDocCategory.enum.design,
        title: '다른 팀 문서',
      },
      f.otherTeamMember.cookie,
    );
    const trashed = await newDoc(key, '지운 문서');
    await tenant().devDoc.update({
      where: { id: trashed.id },
      data: { deletedAt: new Date() },
    });

    for (const id of [
      otherTeam.id,
      otherProject.id,
      trashed.id,
      crypto.randomUUID(),
    ]) {
      const response = await handOff(key, issue.number, [mine.id, id]);
      expect((await problemOf(response, BAD_REQUEST)).code).toBe(
        ErrorCode.IssueLinkDocInvalid,
      );
    }
    const text = await handOff(key, issue.number, ['[[채팅 API 설계]]']);
    expect((await problemOf(text, BAD_REQUEST)).code).toBe(
      ErrorCode.RequestInvalid,
    );
    expect(await timelineLinks(key, issue.number)).toEqual([]);
  });

  it('문서 id로 바꾸기 전에 글로 남긴 기록은 글 그대로 읽는다', async () => {
    const key = await freshProject(f, 'T');
    const issue = await createIssue(f, key, { title: '옛 기록' });
    await tenant().statusUpdate.create({
      data: {
        workspaceId: f.workspaceId,
        issueId: issue.id,
        kind: 'handoff',
        summary: '이어서',
        links: ['[[채팅 API 설계]]'],
      },
    });
    expect(await timelineLinks(key, issue.number)).toEqual([
      [{ kind: 'text', text: '[[채팅 API 설계]]' }],
    ]);
  });
});
