import type { IssueDetail, IssueStatus } from '@polaris/schema';
import { expect } from 'vitest';
import { freshProject } from './dev-doc-fixture.ts';
import type { FakePullRequest } from './fake-github.ts';
import {
  at,
  type ConnectedRepository,
  connectedRepository,
  eventSource,
  type GitHubFixture,
  pullUrl,
  sendWebhook,
} from './github-fixture.ts';
import { addIssueLink, createIssue, readIssue } from './issue-fixture.ts';
import { CREATED, NO_CONTENT } from './qa-case-fixture.ts';

/** App으로 이은 레포와 이슈가 하나씩 있는 프로젝트 */
export interface Scene {
  key: string;
  connected: ConnectedRepository;
  issue: IssueDetail;
}

export async function scene(g: GitHubFixture, prefix: string): Promise<Scene> {
  const key = await freshProject(g.f, prefix);
  const connected = await connectedRepository(g, key);
  const issue = await createIssue(g.f, key, { title: '채팅 API 재연결' });
  return { key, connected, issue };
}

/** 이 레포에서 연 브랜치(이슈 키가 들었다) */
export function headOf({ key, issue, connected }: Scene) {
  return {
    ref: `feat/${key.toLowerCase()}-${issue.number}-chat`,
    repo: { id: connected.github.id },
  };
}

export async function statusOf(
  { f }: GitHubFixture,
  { key, issue }: Scene,
): Promise<IssueStatus> {
  return (await readIssue(f, key, issue.number)).status;
}

/** 이 시각에 머지된 PR */
export function merged(minute: number): Partial<FakePullRequest> {
  return { state: 'closed', merged_at: at(minute), updated_at: at(minute) };
}

export async function linkPullRequest(
  { f }: GitHubFixture,
  { key, issue, connected }: Scene,
  number: number,
): Promise<void> {
  const response = await addIssueLink(
    f,
    { key, number: issue.number },
    { kind: 'github', url: pullUrl(connected, number) },
  );
  expect(response.status).toBe(CREATED);
}

export async function sendBranch(
  g: GitHubFixture,
  { connected }: Scene,
  ref: string,
  refType = 'branch',
): Promise<void> {
  const response = await sendWebhook(g, 'create', {
    ref,
    ref_type: refType,
    ...eventSource(connected),
  });
  expect(response.status).toBe(NO_CONTENT);
}
