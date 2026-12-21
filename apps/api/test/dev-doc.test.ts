import { devDocDate, ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  addRepository,
  callProject,
  createBranch,
  createDevDoc,
  freshProject,
  problemOf,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  BAD_REQUEST,
  NOT_FOUND,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONFLICT = 409;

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

describe('브랜치 폴더(D-7)', () => {
  it('레포 0개면 레포 없음, 1개면 자동, 만든 사람이 담당', async () => {
    const key = await freshProject(f, 'B');
    const none = await createBranch(f, key, { name: 'feat/a' });
    expect(none).toMatchObject({
      name: 'feat/a',
      slug: 'feat-a',
      status: 'active',
      repository: null,
      assignees: [{ userId: f.member.id }],
    });
    const repo = await addRepository(f, key, {
      fullName: 'org/web',
      alias: 'FE',
    });
    const auto = await createBranch(f, key, { name: 'feat/a' });
    expect(auto.repository?.id).toBe(repo.id);
  });

  it('레포 2개 이상이면 레포를 골라야 하고 (레포, 이름)이 유일하다', async () => {
    const key = await freshProject(f, 'M');
    const fe = await addRepository(f, key, {
      fullName: 'org/web',
      alias: 'FE',
    });
    const be = await addRepository(f, key, {
      fullName: 'org/api',
      alias: 'BE',
    });
    const missing = await callProject(
      f,
      `${key}/dev-branches`,
      f.member.cookie,
      {
        method: 'POST',
        body: { name: 'feat/21' },
      },
    );
    expect((await problemOf(missing, BAD_REQUEST)).code).toBe(
      ErrorCode.DevBranchRepositoryRequired,
    );

    await createBranch(f, key, { name: 'feat/21', repositoryId: fe.id });
    await createBranch(f, key, { name: 'feat/21', repositoryId: be.id });
    const duplicate = await callProject(
      f,
      `${key}/dev-branches`,
      f.member.cookie,
      { method: 'POST', body: { name: 'feat/21', repositoryId: fe.id } },
    );
    expect((await problemOf(duplicate, CONFLICT)).code).toBe(
      ErrorCode.DevBranchTaken,
    );
  });
});

describe('새 문서 · 경로 규칙(D-2)', () => {
  it('서버가 경로를 정하고 같은 날 같은 제목이면 -2를 붙인다', async () => {
    const key = await freshProject(f, 'P');
    const branch = await createBranch(f, key, { name: 'feat/12-saved-list' });
    const date = devDocDate(new Date());
    const first = await createDevDoc(f, key, {
      branchId: branch.id,
      category: 'plan',
      title: '저장 목록 계획',
    });
    expect(first).toMatchObject({
      title: '저장 목록 계획',
      fileName: `${date}-저장-목록-계획`,
      path: `feat-12-saved-list/Plan/${date}-저장-목록-계획`,
      category: 'plan',
      date,
      kind: 'markdown',
      branch: { id: branch.id, slug: 'feat-12-saved-list' },
      documents: { agent: null },
    });
    expect(first.documents.human).not.toBeNull();

    const other = await createBranch(f, key, { name: 'feat/13' });
    const second = await createDevDoc(f, key, {
      branchId: other.id,
      category: 'work_log',
      title: '저장 목록 계획',
    });
    expect(second.fileName).toBe(`${date}-저장-목록-계획-2`);
    expect(second.path).toBe(`feat-13/Work-log/${date}-저장-목록-계획-2`);

    const third = await createDevDoc(f, key, {
      branchId: branch.id,
      category: 'plan',
      title: '저장 목록 계획',
    });
    expect(third.fileName).toBe(`${date}-저장-목록-계획-3`);

    const human = await testDb.db.tenant(f.workspaceId).document.findFirst({
      where: { id: first.documents.human ?? '' },
    });
    expect(human).toMatchObject({
      type: 'dev_doc',
      devDocId: first.id,
      variant: 'human',
    });
  });

  it('고정 문서 이름은 쓸 수 없다', async () => {
    const key = await freshProject(f, 'S');
    const branch = await createBranch(f, key, { name: 'feat/x' });
    for (const title of ['API 명세', 'erd', '환경 배포']) {
      const response = await callProject(
        f,
        `${key}/dev-docs`,
        f.member.cookie,
        {
          method: 'POST',
          body: { branchId: branch.id, category: 'design', title },
        },
      );
      expect((await problemOf(response, BAD_REQUEST)).code).toBe(
        ErrorCode.DevDocNameReserved,
      );
    }
  });

  it('폴더 이름으로 쓰면 폴더를 만들고 트리에 보인다', async () => {
    const key = await freshProject(f, 'T');
    const doc = await createDevDoc(f, key, {
      branchName: 'fix/login',
      category: 'troubleshooting',
      title: 'Login 오류',
    });
    expect(doc.branch).toMatchObject({ name: 'fix/login', slug: 'fix-login' });
    await createDevDoc(f, key, {
      branchName: 'fix/login',
      category: 'adr',
      title: '세션 저장',
    });

    const tree = await readTree(f, key);
    expect(tree.branches).toHaveLength(1);
    expect(tree.branches[0]).toMatchObject({
      name: 'fix/login',
      assignees: [{ userId: f.member.id }],
    });
    expect(tree.branches[0]?.docs).toMatchObject([
      { category: 'troubleshooting', hasHuman: true, hasAgent: false },
      { category: 'adr', title: '세션 저장' },
    ]);
  });

  it('branchId · branchName 중 하나만, 다른 프로젝트 폴더는 404', async () => {
    const key = await freshProject(f, 'Q');
    const otherKey = await freshProject(f, 'O');
    const foreign = await createBranch(f, otherKey, { name: 'feat/o' });
    const both = await callProject(f, `${key}/dev-docs`, f.member.cookie, {
      method: 'POST',
      body: {
        branchId: foreign.id,
        branchName: 'feat/o',
        category: 'plan',
        title: '둘 다',
      },
    });
    expect(both.status).toBe(BAD_REQUEST);
    const crossed = await callProject(f, `${key}/dev-docs`, f.member.cookie, {
      method: 'POST',
      body: { branchId: foreign.id, category: 'plan', title: '남의 폴더' },
    });
    expect(crossed.status).toBe(NOT_FOUND);
  });
});

describe('개발 문서 본문의 기획 전용 경로', () => {
  it('개발 문서 document에는 댓글을 달 수 없다(404)', async () => {
    const key = await freshProject(f, 'C');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/comment',
      category: 'design',
      title: '댓글 막기',
    });
    const response = await callProject(
      f,
      `${key}/documents/${doc.documents.human ?? ''}/comment-threads`,
      f.member.cookie,
      {
        method: 'POST',
        body: {
          target: { type: 'block', position: 'AQIDBA==' },
          body: '댓글',
        },
      },
    );
    expect(response.status).toBe(NOT_FOUND);
    const list = await callProject(
      f,
      `${key}/documents/${doc.documents.human ?? ''}/comment-threads`,
      f.member.cookie,
    );
    expect(list.status).toBe(NOT_FOUND);
  });
});
