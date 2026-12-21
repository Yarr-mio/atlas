import type {
  DevBranch,
  DevDocHead,
  DevDocTree,
  ProjectRepository,
} from '@polaris/schema';
import { expect } from 'vitest';
import { jsonRequest, type JsonInit } from './json-request.ts';
import {
  CREATED,
  createProject,
  OK,
  type QaCaseFixture,
  uniqueProjectKey,
} from './qa-case-fixture.ts';

export interface Problem {
  code: string;
}

/** 프로젝트 하위 경로(`<키>/repositories` · `<키>/dev-branches` · `<키>/dev-docs`)를 부른다 */
export function callProject(
  fixture: QaCaseFixture,
  path: string,
  cookie: string,
  init: JsonInit & { team?: string } = {},
): Promise<Response> {
  const { team = fixture.ws, ...request } = init;
  return jsonRequest(
    `${fixture.auth.baseUrl}/workspaces/${team}/projects/${path}`,
    cookie,
    request,
  );
}

/** 테스트마다 레포 수가 다른 새 프로젝트 */
export async function freshProject(
  fixture: QaCaseFixture,
  prefix: string,
): Promise<string> {
  const key = uniqueProjectKey(prefix);
  await createProject(fixture, key, `개발 문서 ${prefix}`);
  return key;
}

async function created<T>(response: Response): Promise<T> {
  expect(response.status).toBe(CREATED);
  return (await response.json()) as T;
}

export async function addRepository(
  fixture: QaCaseFixture,
  projectKey: string,
  body: { fullName: string; alias: string },
  cookie = fixture.member.cookie,
): Promise<ProjectRepository> {
  return created(
    await callProject(fixture, `${projectKey}/repositories`, cookie, {
      method: 'POST',
      body,
    }),
  );
}

export async function createBranch(
  fixture: QaCaseFixture,
  projectKey: string,
  body: { name: string; repositoryId?: string | null },
  cookie = fixture.member.cookie,
): Promise<DevBranch> {
  return created(
    await callProject(fixture, `${projectKey}/dev-branches`, cookie, {
      method: 'POST',
      body,
    }),
  );
}

export async function createDevDoc(
  fixture: QaCaseFixture,
  projectKey: string,
  body: Record<string, unknown>,
  cookie = fixture.member.cookie,
): Promise<DevDocHead> {
  return created(
    await callProject(fixture, `${projectKey}/dev-docs`, cookie, {
      method: 'POST',
      body,
    }),
  );
}

export async function readTree(
  fixture: QaCaseFixture,
  projectKey: string,
  cookie = fixture.member.cookie,
): Promise<DevDocTree> {
  const response = await callProject(
    fixture,
    `${projectKey}/dev-docs/tree`,
    cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as DevDocTree;
}

export async function problemOf(
  response: Response,
  status: number,
): Promise<Problem> {
  expect(response.status).toBe(status);
  return (await response.json()) as Problem;
}

/** 공통 자유 문서(D16) */
export function callCreateCommonDoc(
  fixture: QaCaseFixture,
  projectKey: string,
  title: string,
  cookie = fixture.member.cookie,
): Promise<Response> {
  return callProject(fixture, `${projectKey}/dev-docs/common`, cookie, {
    method: 'POST',
    body: { title },
  });
}

export async function createCommonDevDoc(
  fixture: QaCaseFixture,
  projectKey: string,
  title: string,
  cookie = fixture.member.cookie,
): Promise<DevDocHead> {
  return created(await callCreateCommonDoc(fixture, projectKey, title, cookie));
}

export function callRenameDevDoc(
  fixture: QaCaseFixture,
  projectKey: string,
  devDocId: string,
  title: string,
): Promise<Response> {
  return callProject(
    fixture,
    `${projectKey}/dev-docs/${devDocId}`,
    fixture.member.cookie,
    {
      method: 'PATCH',
      body: { title },
    },
  );
}
