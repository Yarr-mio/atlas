import { type APIRequestContext, expect } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { E2E } from '@/support/env.ts';
import { SESSION_COOKIE } from '@/support/session.ts';

const SUFFIX_BYTES = 4;

export interface TestProject {
  readonly ws: string;
  readonly key: string;
}

const suffix = () => randomBytes(SUFFIX_BYTES).toString('hex');

async function post(
  request: APIRequestContext,
  token: string,
  path: string,
  data: object,
): Promise<void> {
  const response = await request.post(`${E2E.apiUrl}${path}`, {
    data,
    headers: { cookie: `${SESSION_COOKIE}=${token}` },
  });
  expect(response.ok(), await response.text()).toBe(true);
}

/** 새 팀과 프로젝트를 API로 만든다. 프로젝트를 만들면 기획 문서 다섯 개가 함께 생긴다 */
export async function createProject(
  request: APIRequestContext,
  token: string,
): Promise<TestProject> {
  const ws = `e2e-${suffix()}`;
  const key = `E${suffix().toUpperCase()}`;
  await post(request, token, '/workspaces', { name: 'E2E 팀', slug: ws });
  await post(request, token, `/workspaces/${ws}/projects`, {
    name: 'E2E 프로젝트',
    key,
  });
  return { ws, key };
}

export const canvasPath = ({ ws, key }: TestProject) =>
  `/w/${ws}/p/${key}/planning/screens?view=canvas`;

/** 사용자를 기획 문서 승인자(CD-31)로 지정한다 */
export async function addApprover(
  request: APIRequestContext,
  token: string,
  { ws, key }: TestProject,
  userId: string,
): Promise<void> {
  const response = await request.put(
    `${E2E.apiUrl}/workspaces/${ws}/projects/${key}/planning-approvers/${userId}`,
    { headers: { cookie: `${SESSION_COOKIE}=${token}` } },
  );
  expect(response.ok(), await response.text()).toBe(true);
}

/** 팀원으로 들어오는 1회용 초대 링크(K04)를 만들고 그 주소를 돌려준다 */
export async function createInviteLink(
  request: APIRequestContext,
  token: string,
  ws: string,
): Promise<string> {
  const response = await request.post(
    `${E2E.apiUrl}/workspaces/${ws}/invite-links`,
    {
      data: { role: 'member', expiresInDays: 1, maxUses: 1 },
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
    },
  );
  expect(response.ok(), await response.text()).toBe(true);
  return ((await response.json()) as { url: string }).url;
}
