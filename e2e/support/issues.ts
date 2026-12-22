import { type APIRequestContext, expect } from '@playwright/test';
import { E2E } from '@/support/env.ts';
import type { TestProject } from '@/support/project.ts';
import { SESSION_COOKIE } from '@/support/session.ts';

export interface CreatedIssue {
  readonly number: number;
  readonly key: string;
}

/** 이슈 하나를 API로 만든다(상태 기본 todo, 그 열 맨 아래) */
export async function createIssue(
  request: APIRequestContext,
  token: string,
  { ws, key }: TestProject,
  title: string,
): Promise<CreatedIssue> {
  const response = await request.post(
    `${E2E.apiUrl}/workspaces/${ws}/projects/${key}/issues`,
    { data: { title }, headers: { cookie: `${SESSION_COOKIE}=${token}` } },
  );
  expect(response.ok(), await response.text()).toBe(true);
  const issue = (await response.json()) as CreatedIssue;
  return { number: issue.number, key: issue.key };
}

export const issueBoardPath = ({ ws, key }: TestProject) =>
  `/w/${ws}/p/${key}/issues`;
