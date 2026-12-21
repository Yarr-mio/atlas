import { AuditAction, ErrorCode, FIXED_DEV_DOC_KINDS } from '@polaris/schema';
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
  NO_CONTENT,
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

function auditCount(action: AuditAction, targetId: string): Promise<number> {
  return testDb.db
    .tenant(f.workspaceId)
    .auditLog.count({ where: { action, targetId } });
}

describe('레포 등록(D-13)', () => {
  it('owner/name은 소문자로 맞춰 등록하고 감사 로그에 남긴다', async () => {
    const key = await freshProject(f, 'R');
    const repo = await addRepository(f, key, {
      fullName: 'Org/Atlas-Web',
      alias: 'FE',
    });
    expect(repo).toMatchObject({
      owner: 'org',
      name: 'atlas-web',
      fullName: 'org/atlas-web',
      alias: 'FE',
      source: 'manual',
    });
    const list = await callProject(f, `${key}/repositories`, f.teammate.cookie);
    expect(list.status).toBe(OK);
    expect(await list.json()).toMatchObject({ items: [{ id: repo.id }] });
    expect(await auditCount(AuditAction.RepositoryAdd, repo.id)).toBe(1);
  });

  it('별칭은 프로젝트 안에서 유일하고 같은 레포는 두 번 못 단다', async () => {
    const key = await freshProject(f, 'U');
    await addRepository(f, key, { fullName: 'org/web', alias: 'FE' });
    const sameAlias = await callProject(
      f,
      `${key}/repositories`,
      f.member.cookie,
      { method: 'POST', body: { fullName: 'org/api', alias: 'FE' } },
    );
    expect((await problemOf(sameAlias, CONFLICT)).code).toBe(
      ErrorCode.RepositoryAliasTaken,
    );
    const sameRepo = await callProject(
      f,
      `${key}/repositories`,
      f.member.cookie,
      { method: 'POST', body: { fullName: 'ORG/web', alias: 'WEB' } },
    );
    expect((await problemOf(sameRepo, CONFLICT)).code).toBe(
      ErrorCode.RepositoryTaken,
    );

    const otherKey = await freshProject(f, 'V');
    await addRepository(f, otherKey, { fullName: 'org/web', alias: 'FE' });
  });

  it('별칭 2~12자 · owner/name 형식이 아니면 400', async () => {
    const key = await freshProject(f, 'L');
    for (const body of [
      { fullName: 'org/web', alias: 'F' },
      { fullName: 'org/web', alias: 'ABCDEFGHIJKLM' },
      { fullName: 'org', alias: 'FE' },
      { fullName: 'org/web/extra', alias: 'FE' },
    ]) {
      const response = await callProject(
        f,
        `${key}/repositories`,
        f.member.cookie,
        { method: 'POST', body },
      );
      expect(response.status).toBe(BAD_REQUEST);
    }
  });

  it('별칭을 바꾸고 해제하면 그 폴더는 "레포 없음"이 되고 문서는 남는다', async () => {
    const key = await freshProject(f, 'D');
    const repo = await addRepository(f, key, {
      fullName: 'org/api',
      alias: 'BE',
    });
    const renamed = await callProject(
      f,
      `${key}/repositories/${repo.id}`,
      f.member.cookie,
      { method: 'PATCH', body: { alias: 'API' } },
    );
    expect(renamed.status).toBe(OK);
    expect(await renamed.json()).toMatchObject({ alias: 'API' });
    expect(await auditCount(AuditAction.RepositoryAliasChange, repo.id)).toBe(
      1,
    );

    const branch = await createBranch(f, key, { name: 'feat/21-chat-api' });
    expect(branch.repository).toMatchObject({ id: repo.id, alias: 'API' });
    const doc = await createDevDoc(f, key, {
      branchId: branch.id,
      category: 'design',
      title: 'chat api 분석',
    });

    const removed = await callProject(
      f,
      `${key}/repositories/${repo.id}`,
      f.member.cookie,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect(await auditCount(AuditAction.RepositoryRemove, repo.id)).toBe(1);

    const tree = await readTree(f, key);
    expect(tree.repositories).toEqual([]);
    expect(tree.branches).toMatchObject([
      { id: branch.id, repository: null, docs: [{ id: doc.id }] },
    ]);
    const head = await callProject(
      f,
      `${key}/dev-docs/${doc.id}`,
      f.member.cookie,
    );
    expect(await head.json()).toMatchObject({ repository: null });

    const again = await callProject(
      f,
      `${key}/repositories/${repo.id}`,
      f.member.cookie,
      { method: 'DELETE' },
    );
    expect(again.status).toBe(NOT_FOUND);
    await addRepository(f, key, { fullName: 'org/api', alias: 'API' });
  });
});

describe('다른 팀 데이터', () => {
  it('다른 팀 사람은 이 팀 레포 · 트리 · 문서를 못 보고 같은 키의 자기 프로젝트는 비어 있다', async () => {
    const repo = await addRepository(f, PROJECT_KEY, {
      fullName: 'org/team-a',
      alias: 'TA',
    });
    const doc = await createDevDoc(f, PROJECT_KEY, {
      branchName: 'feat/team-a',
      category: 'design',
      title: '팀 A 문서',
    });

    const outsider = f.otherTeamMember.cookie;
    for (const path of [
      'repositories',
      'dev-docs/tree',
      `dev-docs/${doc.id}`,
    ]) {
      const response = await callProject(f, `${PROJECT_KEY}/${path}`, outsider);
      expect(response.status).toBe(NOT_FOUND);
    }

    const ownTree = await readTree(
      { ...f, ws: f.otherWs },
      PROJECT_KEY,
      outsider,
    );
    expect({
      ...ownTree,
      common: ownTree.common.map((doc) => doc.kind),
    }).toEqual({
      common: [...FIXED_DEV_DOC_KINDS],
      repositories: [],
      branches: [],
    });
    const crossDoc = await callProject(
      f,
      `${PROJECT_KEY}/dev-docs/${doc.id}`,
      outsider,
      { team: f.otherWs },
    );
    expect(crossDoc.status).toBe(NOT_FOUND);
    const crossRepo = await callProject(
      f,
      `${PROJECT_KEY}/repositories/${repo.id}`,
      outsider,
      { team: f.otherWs, method: 'DELETE' },
    );
    expect(crossRepo.status).toBe(NOT_FOUND);
  });
});
