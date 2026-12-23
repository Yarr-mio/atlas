import { type APIRequestContext, expect } from '@playwright/test';
import { E2E } from '@/support/env.ts';
import type { TestProject } from '@/support/project.ts';
import { SESSION_COOKIE } from '@/support/session.ts';

const BRANCH = 'feat/e2e-manage';
const CATEGORY = 'design';

export interface CreatedDevDoc {
  readonly id: string;
  readonly fileName: string;
}

/** 브랜치 폴더 문서 하나를 API로 만든다(폴더가 없으면 함께 만든다) */
export async function createDevDoc(
  request: APIRequestContext,
  token: string,
  { ws, key }: TestProject,
  title: string,
): Promise<CreatedDevDoc> {
  const response = await request.post(
    `${E2E.apiUrl}/workspaces/${ws}/projects/${key}/dev-docs`,
    {
      data: { branchName: BRANCH, category: CATEGORY, title },
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
    },
  );
  expect(response.ok(), await response.text()).toBe(true);
  const head = (await response.json()) as CreatedDevDoc;
  return { id: head.id, fileName: head.fileName };
}

export const devDocPath = ({ ws, key }: TestProject, id: string) =>
  `/w/${ws}/p/${key}/docs/${id}`;

export type DevDocStatus = 'todo' | 'in_progress' | 'done';

/** 개발 문서의 상태를 API로 바꾼다 */
export async function setDevDocStatus(
  request: APIRequestContext,
  token: string,
  { ws, key }: TestProject,
  { id, status }: { id: string; status: DevDocStatus },
): Promise<void> {
  const response = await request.patch(
    `${E2E.apiUrl}/workspaces/${ws}/projects/${key}/dev-docs/${id}/properties`,
    { data: { status }, headers: { cookie: `${SESSION_COOKIE}=${token}` } },
  );
  expect(response.ok(), await response.text()).toBe(true);
}
