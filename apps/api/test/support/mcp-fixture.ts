import { type CreatedAgentGrant, MCP_PATH } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import { type AuthApp, cookieHeader } from './auth-app.ts';
import type { TestDatabase } from './test-database.ts';

const CREATED = 201;
const SLUG_SUFFIX_LEN = 8;

export interface TeamFixture {
  id: string;
  slug: string;
  projectDirectId: string;
  projectOtherId: string;
}

export interface UserFixture {
  id: string;
  cookie: string;
}

export interface McpFixtureContext {
  testDb: TestDatabase;
  auth: AuthApp;
}

export async function createTeam(
  ctx: McpFixtureContext,
  name: string,
): Promise<TeamFixture> {
  const slug = `team-${randomUUID().slice(0, SLUG_SUFFIX_LEN)}`;
  const workspace = await ctx.testDb.db.global.workspace.create({
    data: { slug, name, agentGuide: '항상 한국어로 답변한다.' },
  });
  const tenant = ctx.testDb.db.tenant(workspace.id);
  const projectDirect = await tenant.project.create({
    data: {
      workspaceId: workspace.id,
      key: 'ATLAS',
      name: 'Atlas Core',
      settings: {
        agentPlanningWritePolicy: 'direct_all',
        agentDirectEdit: true,
      },
    },
  });
  const projectOther = await tenant.project.create({
    data: {
      workspaceId: workspace.id,
      key: 'WEB',
      name: 'Web App',
      settings: {
        agentPlanningWritePolicy: 'propose_all',
        agentDirectEdit: false,
      },
    },
  });
  return {
    id: workspace.id,
    slug,
    projectDirectId: projectDirect.id,
    projectOtherId: projectOther.id,
  };
}

export async function createMember(
  ctx: McpFixtureContext,
  team: TeamFixture,
  role: 'owner' | 'admin' | 'member',
): Promise<UserFixture> {
  const user = await ctx.testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '테스터' },
  });
  await ctx.testDb.db.tenant(team.id).workspaceMember.create({
    data: { workspaceId: team.id, userId: user.id, role },
  });
  const token = await ctx.auth.app.get(SessionService).create(user.id, null);
  return {
    id: user.id,
    cookie: cookieHeader({ [AuthCookie.Session]: token }),
  };
}

export function restRequest(
  auth: AuthApp,
  path: string,
  cookie: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${auth.baseUrl}${path}`, {
    ...init,
    headers: {
      cookie,
      'content-type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

export function mcpCall(
  auth: AuthApp,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  return fetch(`${auth.baseUrl}${MCP_PATH}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

export async function createPat(
  auth: AuthApp,
  team: TeamFixture,
  cookie: string,
  input: { name: string; scopes: string[]; projectIds?: string[] },
): Promise<CreatedAgentGrant> {
  const res = await restRequest(
    auth,
    `/workspaces/${team.slug}/agent-grants`,
    cookie,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
  expect(res.status).toBe(CREATED);
  return (await res.json()) as CreatedAgentGrant;
}

export async function parseMcpJson(res: Response): Promise<unknown> {
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('text/event-stream')) {
    const text = await res.text();
    const dataLine = text.split('\n').find((line) => line.startsWith('data: '));
    if (!dataLine) {
      throw new Error(`SSE 응답에 data 라인이 없음: ${text}`);
    }
    return JSON.parse(dataLine.slice('data: '.length));
  }
  return res.json();
}
