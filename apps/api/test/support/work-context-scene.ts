import type { WorkContextResult } from '@/modules/issue/issue-work-context.service.ts';
import { type AuthApp, startAuthApp } from './auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  type TeamFixture,
  type UserFixture,
} from './mcp-fixture.ts';
import { callMcpTool } from './mcp-tools-seed.ts';
import { type QueryCounter, startQueryCounter } from './query-counter.ts';
import { startTestDatabase, type TestDatabase } from './test-database.ts';
import {
  createDoc,
  createIssueRow,
  createMergedPullRequest,
  createPrd,
  createRepository,
  createRequirement,
  fillIssue,
  type IssueRow,
  linkBranch,
  linkTargets,
  type WorkContextScope,
} from './work-context-fixture.ts';

export const ATLAS = 'ATLAS';
export const WEB = 'WEB';
/** ATLAS 프로젝트가 GitHub App으로 이은 `org/atlas` */
export const REPOSITORY = 'atlas';
const GITHUB_ID = 9001;

export interface WorkContextScene {
  testDb: TestDatabase;
  auth: AuthApp;
  counter: QueryCounter;
  team: TeamFixture;
  member: UserFixture;
  atlas: WorkContextScope;
  web: WorkContextScope;
  prdId: string;
  token: string;
  stop(): Promise<void>;
}

export async function readToken(
  auth: AuthApp,
  owner: { team: TeamFixture; member: UserFixture },
  projectIds?: string[],
): Promise<string> {
  const pat = await createPat(auth, owner.team, owner.member.cookie, {
    name: '읽기',
    scopes: ['read'],
    projectIds,
  });
  return pat.token;
}

/** 프로젝트 둘(ATLAS · WEB)인 팀과 읽기 토큰. 앱이 보낸 SQL을 counter로 센다 */
export async function startWorkContextScene(): Promise<WorkContextScene> {
  const testDb = await startTestDatabase();
  const counter = startQueryCounter(testDb.databaseUrl);
  const auth = await startAuthApp(testDb.databaseUrl, {
    overrides: [counter.override],
  });
  const team = await createTeam({ testDb, auth }, '작업 맥락 팀');
  const member = await createMember({ testDb, auth }, team, 'member');
  const atlas = { testDb, team, member, projectId: team.projectDirectId };
  const prdId = await createPrd(atlas);
  await createRepository(atlas, REPOSITORY, GITHUB_ID);
  return {
    testDb,
    auth,
    counter,
    team,
    member,
    atlas,
    web: { ...atlas, projectId: team.projectOtherId },
    prdId,
    token: await readToken(auth, { team, member }),
    async stop() {
      await auth.app.close();
      await counter.stop();
      await testDb.stop();
    },
  };
}

export function callWorkContext<T = WorkContextResult>(
  { auth, token }: Pick<WorkContextScene, 'auth' | 'token'>,
  args: Record<string, unknown>,
) {
  return callMcpTool<T>(auth, token, 'get_work_context', args);
}

/** 관계를 모두 채우고 개발 문서 · 기획 항목 · PR을 이은 ATLAS 이슈를 브랜치에 붙인다 */
export async function linkedIssue(
  { atlas, prdId }: Pick<WorkContextScene, 'atlas' | 'prdId'>,
  branchId: string,
  number: number,
): Promise<IssueRow> {
  const issue = await createIssueRow(atlas, number);
  await linkBranch(atlas, branchId, issue.id);
  await fillIssue(atlas, issue);
  const doc = await createDoc(atlas, `문서 ${number}`);
  const item = await createRequirement(atlas, prdId, `항목 ${number}`);
  const url = await createMergedPullRequest(atlas, REPOSITORY, number);
  await linkTargets(atlas, issue.id, [
    { devDocId: doc.id },
    { anchorId: item.id },
    { externalKind: 'github_pr', url },
  ]);
  return issue;
}
