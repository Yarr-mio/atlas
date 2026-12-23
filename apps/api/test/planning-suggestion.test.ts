import { deletePrdRow } from '@polaris/doc-model';
import { ErrorCode, type PlanningSuggestionList } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  addRepository,
  callProject,
  createBranch,
  createDevDoc,
  freshProject,
  problemOf,
} from './support/dev-doc-fixture.ts';
import {
  addFr,
  addScreen,
  linkDevDoc,
  type PlanningDraft,
  planningDraft,
} from './support/dev-link-fixture.ts';
import {
  addedLink,
  addIssueLink,
  createIssue,
} from './support/issue-fixture.ts';
import {
  BAD_REQUEST,
  NOT_FOUND,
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

function callSuggestions(
  key: string,
  query: Record<string, string>,
  cookie = f.member.cookie,
): Promise<Response> {
  const search = new URLSearchParams(query).toString();
  return callProject(f, `${key}/dev-links/suggestions?${search}`, cookie);
}

/** `[이름, 근거들]` 목록 */
async function suggested(key: string, query: Record<string, string>) {
  const response = await callSuggestions(key, query);
  expect(response.status).toBe(OK);
  const { items } = (await response.json()) as PlanningSuggestionList;
  return items.map(({ target, reasons }) => [target.label, reasons]);
}

async function issueWith(
  key: string,
  { documentId }: PlanningDraft,
  itemKeys: string[],
): Promise<number> {
  const { number } = await createIssue(f, key, { title: '이슈' });
  for (const itemKey of itemKeys) {
    await addedLink(
      await addIssueLink(
        f,
        { key, number },
        { kind: 'planning', anchor: { documentId, itemKey } },
      ),
    );
  }
  return number;
}

function docIn(key: string, branchName: string, title: string) {
  return createDevDoc(f, key, { branchName, category: 'plan', title });
}

describe('기획 연결 제안(D-17)', () => {
  it('세 근거의 후보를 모으고, 겹친 항목은 하나로 합쳐 근거를 모두 싣는다', async () => {
    const key = await freshProject(f, 'S');
    const prd = await planningDraft(f, key, 'prd');
    const send = addFr(prd, '채팅 메시지 보내기');
    const list = addFr(prd, '대화 목록');
    addFr(prd, '공고 저장');
    await prd.save();
    const screens = await planningDraft(f, key, 'screens');
    addScreen(screens, '채팅방');
    await screens.save();

    const number = await issueWith(key, prd, [send]);
    const branchName = `feat/${key.toLowerCase()}-${number}-chat`;
    const first = await docIn(key, branchName, '첫 문서');
    const second = await docIn(key, branchName, '둘째 문서');
    const elsewhere = await docIn(key, 'feat/other', '다른 폴더 문서');
    linkDevDoc(prd, list, first.id);
    linkDevDoc(prd, list, second.id);
    linkDevDoc(prd, send, first.id);
    linkDevDoc(prd, addFr(prd, '다른 폴더 요구사항'), elsewhere.id);
    await prd.save();

    const strong = [
      { kind: 'branch_issue', issueKeys: [`${key}-${number}`] },
      { kind: 'folder_docs', count: 1 },
    ];
    const viaFolder = ['대화 목록', [{ kind: 'folder_docs', count: 2 }]];
    const expected = [
      ['채팅 메시지 보내기', [...strong, { kind: 'title' }]],
      viaFolder,
      ['채팅방', [{ kind: 'title' }]],
    ];
    const title = '채팅 API 설계';
    const branchId = first.branch?.id ?? '';
    expect(await suggested(key, { branchId, title })).toEqual(expected);
    expect(await suggested(key, { branchName, title })).toEqual(expected);
    expect(await suggested(key, { branchId })).toEqual([
      ['채팅 메시지 보내기', strong],
      viaFolder,
    ]);
  });

  it('아직 없는 폴더도 이름의 이슈 키로 찾고, 후보가 없으면 빈 목록이다', async () => {
    const key = await freshProject(f, 'N');
    const prd = await planningDraft(f, key, 'prd');
    const fr = addFr(prd, '공고 저장');
    await prd.save();
    const number = await issueWith(key, prd, [fr]);
    const reasons = [{ kind: 'branch_issue', issueKeys: [`${key}-${number}`] }];
    expect(await suggested(key, { branchName: `${key}-${number}` })).toEqual([
      ['공고 저장', reasons],
    ]);
    expect(
      await suggested(key, { branchName: 'feat/none', title: '아무 말' }),
    ).toEqual([]);
    expect(
      await suggested(key, { branchName: `feat/${key}-99999999999` }),
    ).toEqual([]);
    expect(
      await tenant().devBranch.count({ where: { project: { key } } }),
    ).toBe(0);
  });

  it('지운 항목 · 지운 이슈 · 휴지통에 있는 문서의 연결은 빠진다', async () => {
    const key = await freshProject(f, 'D');
    const prd = await planningDraft(f, key, 'prd');
    const gone = addFr(prd, '지운 요구사항');
    const viaIssue = addFr(prd, '이슈로만');
    const viaDoc = addFr(prd, '문서로만');
    await prd.save();
    const number = await issueWith(key, prd, [gone, viaIssue]);
    const branchName = `feat/${key}-${number}`;
    const doc = await docIn(key, branchName, '설계');
    linkDevDoc(prd, gone, doc.id);
    linkDevDoc(prd, viaDoc, doc.id);
    await prd.save();
    const query = { branchName, title: '지운 요구사항' };
    const labels = async () =>
      (await suggested(key, query)).map(([label]) => label);
    expect(await labels()).toEqual(['지운 요구사항', '이슈로만', '문서로만']);

    deletePrdRow(prd.doc, gone);
    await prd.save();
    expect(await labels()).toEqual(['이슈로만', '문서로만']);

    const trashedAt = { deletedAt: new Date() };
    await tenant().devDoc.update({ where: { id: doc.id }, data: trashedAt });
    expect(await labels()).toEqual(['이슈로만']);
    await tenant().issue.updateMany({
      where: { number, project: { key } },
      data: trashedAt,
    });
    expect(await labels()).toEqual([]);
  });

  it('레포가 여럿이면 같은 이름이라도 고른 레포의 폴더만 본다', async () => {
    const key = await freshProject(f, 'R');
    const fe = await addRepository(f, key, { fullName: 'o/web', alias: 'FE' });
    const be = await addRepository(f, key, { fullName: 'o/api', alias: 'BE' });
    const prd = await planningDraft(f, key, 'prd');
    const fr = addFr(prd, '공고 저장');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/a',
      repositoryId: fe.id,
      category: 'plan',
      title: '문서',
    });
    linkDevDoc(prd, fr, doc.id);
    await prd.save();
    const named = { branchName: 'feat/a' };
    expect(await suggested(key, { ...named, repositoryId: fe.id })).toEqual([
      ['공고 저장', [{ kind: 'folder_docs', count: 1 }]],
    ]);
    expect(await suggested(key, { ...named, repositoryId: be.id })).toEqual([]);
    const unpicked = await problemOf(
      await callSuggestions(key, named),
      BAD_REQUEST,
    );
    expect(unpicked.code).toBe(ErrorCode.DevBranchRepositoryRequired);
  });

  it('다른 팀 · 다른 프로젝트의 폴더는 404, 다른 프로젝트의 항목은 나오지 않는다', async () => {
    const key = await freshProject(f, 'A');
    const other = await freshProject(f, 'B');
    const prd = await planningDraft(f, other, 'prd');
    addFr(prd, '남의 요구사항');
    await prd.save();
    const mine = await createBranch(f, key, { name: 'feat/a' });
    const foreign = await createBranch(f, other, { name: 'feat/b' });
    const refused = await Promise.all([
      callSuggestions(key, { branchId: mine.id }, f.otherTeamMember.cookie),
      callSuggestions(key, { branchName: 'feat/a' }, f.otherTeamMember.cookie),
      callSuggestions(key, { branchId: foreign.id }),
    ]);
    expect(refused.map(({ status }) => status)).toEqual(
      refused.map(() => NOT_FOUND),
    );
    const query = { branchId: mine.id, title: '남의 요구사항' };
    expect(await suggested(key, query)).toEqual([]);
    expect((await callSuggestions(key, {})).status).toBe(BAD_REQUEST);
  });
});
