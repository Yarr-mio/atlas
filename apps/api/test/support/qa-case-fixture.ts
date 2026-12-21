import { randomUUID } from 'node:crypto';
import type { QaCase } from '@polaris/schema';
import { expect } from 'vitest';
import type { AuthApp } from './auth-app.ts';
import { jsonRequest, type JsonInit } from './json-request.ts';
import {
  addMember,
  type SignedInUser,
  signedInUser,
} from './signed-in-user.ts';
import type { TestDatabase } from './test-database.ts';

export const PROJECT_KEY = 'ATLAS';
export const OTHER_PROJECT_KEY = 'OTHER';
export const CREATED = 201;
export const OK = 200;
export const NO_CONTENT = 204;
export const BAD_REQUEST = 400;
export const NOT_FOUND = 404;

export interface QaCaseFixture {
  testDb: TestDatabase;
  auth: AuthApp;
  ws: string;
  otherWs: string;
  workspaceId: string;
  owner: SignedInUser;
  member: SignedInUser;
  teammate: SignedInUser;
  outsider: SignedInUser;
  otherTeamMember: SignedInUser;
}

export async function startQaCaseFixture(
  testDb: TestDatabase,
  auth: AuthApp,
): Promise<QaCaseFixture> {
  const ws = `team-${randomUUID().slice(0, 8)}`;
  const otherWs = `other-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: 'Polaris 팀' },
  });
  await testDb.db.tenant(workspace.id).project.create({
    data: { workspaceId: workspace.id, key: PROJECT_KEY, name: 'Atlas' },
  });
  await testDb.db.tenant(workspace.id).project.create({
    data: { workspaceId: workspace.id, key: OTHER_PROJECT_KEY, name: 'Other' },
  });

  const owner = await signedInUser(testDb, auth);
  const member = await signedInUser(testDb, auth);
  const teammate = await signedInUser(testDb, auth);
  const outsider = await signedInUser(testDb, auth);
  await addMember(testDb, workspace.id, owner.id, 'owner');
  await addMember(testDb, workspace.id, member.id);
  await addMember(testDb, workspace.id, teammate.id);

  const other = await testDb.db.global.workspace.create({
    data: { slug: otherWs, name: '다른 팀' },
  });
  const otherTeamMember = await signedInUser(testDb, auth);
  await addMember(testDb, other.id, otherTeamMember.id, 'owner');
  await testDb.db.tenant(other.id).project.create({
    data: { workspaceId: other.id, key: PROJECT_KEY, name: 'Atlas' },
  });

  return {
    testDb,
    auth,
    ws,
    otherWs,
    workspaceId: workspace.id,
    owner,
    member,
    teammate,
    outsider,
    otherTeamMember,
  };
}

export function qaCasesUrl(
  fixture: QaCaseFixture,
  projectKey = PROJECT_KEY,
  team = fixture.ws,
): string {
  return `${fixture.auth.baseUrl}/workspaces/${team}/projects/${projectKey}/qa-cases`;
}

export function callQa(
  fixture: QaCaseFixture,
  path: string,
  cookie: string,
  init: JsonInit & { projectKey?: string } = {},
): Promise<Response> {
  const { projectKey = PROJECT_KEY, ...request } = init;
  return jsonRequest(
    `${qaCasesUrl(fixture, projectKey)}${path}`,
    cookie,
    request,
  );
}

export async function createQaCase(
  fixture: QaCaseFixture,
  cookie: string,
  body: Record<string, unknown>,
  projectKey = PROJECT_KEY,
): Promise<QaCase> {
  const response = await callQa(fixture, '', cookie, {
    method: 'POST',
    body,
    projectKey,
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaCase;
}

export async function createProject(
  fixture: QaCaseFixture,
  key: string,
  name: string,
): Promise<void> {
  const response = await jsonRequest(
    `${fixture.auth.baseUrl}/workspaces/${fixture.ws}/projects`,
    fixture.owner.cookie,
    { method: 'POST', body: { name, key } },
  );
  expect(response.status).toBe(CREATED);
}

export function uniqueProjectKey(prefix: string): string {
  return `${prefix}${randomUUID().replace(/\D/g, '').slice(0, 5)}`;
}
