import { randomUUID } from 'node:crypto';
import type {
  DevDocExternalLink,
  GitHubConnectStart,
  IssueStatus,
  ProjectRepository,
  ProjectRepositoryList,
} from '@polaris/schema';
import { expect } from 'vitest';
import { signWebhook } from '@/modules/github/webhook-signature.ts';
import { APP_ORIGIN, type AuthApp, startAuthApp } from './auth-app.ts';
import {
  addRepository,
  callProject,
  createCommonDevDoc,
} from './dev-doc-fixture.ts';
import {
  FakeGitHub,
  type FakePullRequest,
  type FakeRepository,
  WEBHOOK_SECRET,
} from './fake-github.ts';
import {
  CREATED,
  NO_CONTENT,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './qa-case-fixture.ts';
import { startTestDatabase, type TestDatabase } from './test-database.ts';

export const LOGIN = 'octocat';
const FOUND = 302;

export interface GitHubFixture {
  testDb: TestDatabase;
  auth: AuthApp;
  github: FakeGitHub;
  f: QaCaseFixture;
  stop(): Promise<void>;
}

export async function startGitHubFixture(): Promise<GitHubFixture> {
  const testDb = await startTestDatabase();
  const github = new FakeGitHub();
  await github.start();
  const auth = await startAuthApp(testDb.databaseUrl, {
    overrides: [github.override],
  });
  const f = await startQaCaseFixture(testDb, auth);
  return {
    testDb,
    auth,
    github,
    f,
    async stop() {
      await auth.app.close();
      await github.stop();
      await testDb.stop();
    },
  };
}

let nextId = 1000;
/** 테스트마다 겹치지 않는 GitHub id */
export function uniqueId(): number {
  nextId += 1;
  return nextId;
}

export function uniqueRepository(prefix = 'atlas'): FakeRepository {
  const id = uniqueId();
  return { id, fullName: `org/${prefix}-${id}` };
}

export async function readRepositories(
  { f }: GitHubFixture,
  projectKey: string,
): Promise<ProjectRepositoryList> {
  const response = await callProject(
    f,
    `${projectKey}/repositories`,
    f.member.cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as ProjectRepositoryList;
}

export function callStart(
  { f }: GitHubFixture,
  projectKey: string,
  repositoryId: string,
  cookie = f.member.cookie,
): Promise<Response> {
  return callProject(
    f,
    `${projectKey}/repositories/${repositoryId}/github-app`,
    cookie,
    { method: 'POST' },
  );
}

/** 연결을 시작하고 GitHub로 보낸 state를 꺼낸다 */
export async function startConnect(
  g: GitHubFixture,
  projectKey: string,
  repositoryId: string,
): Promise<string> {
  const response = await callStart(g, projectKey, repositoryId);
  expect(response.status).toBe(OK);
  const { url } = (await response.json()) as GitHubConnectStart;
  expect(new URL(url).pathname).toBe('/login/oauth/authorize');
  return stateOf(url);
}

export function stateOf(url: string): string {
  return new URL(url).searchParams.get('state') ?? '';
}

/** GitHub가 돌려보낸 요청(`/github/setup` · `/github/callback`) */
export function returnFromGitHub(
  { auth, f }: GitHubFixture,
  path: 'setup' | 'callback',
  query: Record<string, string>,
  cookie = f.member.cookie,
): Promise<Response> {
  return fetch(
    `${auth.baseUrl}/github/${path}?${new URLSearchParams(query).toString()}`,
    { headers: { cookie }, redirect: 'manual' },
  );
}

/** 사람이 이슈 상태를 직접 바꾼 것처럼 만든다 */
export async function moveIssue(
  { testDb, f }: GitHubFixture,
  issueId: string,
  status: IssueStatus,
): Promise<void> {
  await testDb.db
    .tenant(f.workspaceId)
    .issue.update({ where: { id: issueId }, data: { status } });
}

export function locationOf(response: Response): string {
  expect(response.status).toBe(FOUND);
  return response.headers.get('location') ?? '';
}

/** F09로 돌아온 결과(`?github=<결과>`) */
export function resultOf(response: Response): string | null {
  const location = locationOf(response);
  expect(location.startsWith(`${APP_ORIGIN}/w/`)).toBe(true);
  return new URL(location).searchParams.get('github');
}

export interface ConnectedRepository {
  repository: ProjectRepository;
  installationId: number;
  github: FakeRepository;
}

/** 레포를 등록하고, 이미 설치된 App에 인가 한 번으로 잇는다 */
export async function connectedRepository(
  g: GitHubFixture,
  projectKey: string,
  { alias = 'BE', github = uniqueRepository() } = {},
): Promise<ConnectedRepository> {
  const installationId = uniqueId();
  const repository = await addRepository(g.f, projectKey, {
    fullName: github.fullName,
    alias,
  });
  g.github.install(installationId, [github]);
  g.github.grant(LOGIN, installationId);
  const state = await startConnect(g, projectKey, repository.id);
  const response = await returnFromGitHub(g, 'callback', {
    code: g.github.codeFor(LOGIN),
    state,
  });
  expect(resultOf(response)).toBe('connected');
  return { repository, installationId, github };
}

export interface WebhookOptions {
  deliveryId?: string;
  /** null이면 서명을 싣지 않는다 */
  signature?: string | null;
}

export function sendWebhook(
  { auth }: GitHubFixture,
  event: string,
  payload: unknown,
  { deliveryId = randomUUID(), signature }: WebhookOptions = {},
): Promise<Response> {
  const body = JSON.stringify(payload);
  const signed =
    signature === undefined
      ? signWebhook(WEBHOOK_SECRET, Buffer.from(body))
      : signature;
  return fetch(`${auth.baseUrl}/github/webhook`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-github-event': event,
      'x-github-delivery': deliveryId,
      ...(signed === null ? {} : { 'x-hub-signature-256': signed }),
    },
    body,
  });
}

/** 연 · 닫은 시각을 분으로 적는다(`at(3)` = 3분 뒤) */
export function at(minute: number): string {
  return new Date(Date.UTC(2026, 11, 24, 1, minute)).toISOString();
}

export function pullRequest(
  { github }: Pick<ConnectedRepository, 'github'>,
  patch: Partial<FakePullRequest> & { number: number },
): FakePullRequest {
  return {
    title: `PR ${patch.number}`,
    state: 'open',
    draft: false,
    merged_at: null,
    updated_at: at(0),
    head: { ref: 'feat/none', repo: { id: github.id } },
    base: { repo: { id: github.id } },
    ...patch,
  };
}

export function eventSource({
  github,
  installationId,
}: Pick<ConnectedRepository, 'github' | 'installationId'>) {
  return {
    installation: { id: installationId },
    repository: { id: github.id, full_name: github.fullName },
  };
}

export async function sendPullRequest(
  g: GitHubFixture,
  connected: ConnectedRepository,
  action: string,
  {
    deliveryId,
    ...patch
  }: Partial<FakePullRequest> & { number: number; deliveryId?: string },
): Promise<void> {
  const response = await sendWebhook(
    g,
    'pull_request',
    {
      action,
      ...eventSource(connected),
      pull_request: pullRequest(connected, patch),
    },
    { deliveryId },
  );
  expect(response.status).toBe(NO_CONTENT);
}

export function pullUrl(
  { github }: Pick<ConnectedRepository, 'github'>,
  number: number,
): string {
  return `https://github.com/${github.fullName}/pull/${number}`;
}

/** 새 개발 문서에 PR을 붙인다 */
export async function docWithPullRequest(
  { f }: GitHubFixture,
  projectKey: string,
  url: string,
): Promise<{ docId: string; link: DevDocExternalLink }> {
  const doc = await createCommonDevDoc(
    f,
    projectKey,
    `문서 ${randomUUID().slice(0, 8)}`,
  );
  const response = await callProject(
    f,
    `${projectKey}/dev-docs/${doc.id}/external-links`,
    f.member.cookie,
    { method: 'POST', body: { url } },
  );
  expect(response.status).toBe(CREATED);
  return { docId: doc.id, link: (await response.json()) as DevDocExternalLink };
}

export async function docPullRequest(
  { f }: GitHubFixture,
  projectKey: string,
  docId: string,
): Promise<DevDocExternalLink['pullRequest'] | undefined> {
  const response = await callProject(
    f,
    `${projectKey}/dev-docs/${docId}/external-links`,
    f.member.cookie,
  );
  expect(response.status).toBe(OK);
  const { items } = (await response.json()) as { items: DevDocExternalLink[] };
  return items[0]?.pullRequest;
}
