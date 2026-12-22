import type {
  IssueDetail,
  IssueLink,
  IssueLinkList,
  IssueSummary,
} from '@polaris/schema';
import { expect } from 'vitest';
import { callProject } from './dev-doc-fixture.ts';
import type { JsonInit } from './json-request.ts';
import { CREATED, OK, type QaCaseFixture } from './qa-case-fixture.ts';

/** `<키>/issues<path>` */
export function callIssues(
  f: QaCaseFixture,
  key: string,
  path: string,
  init: JsonInit & { team?: string; cookie?: string } = {},
): Promise<Response> {
  const { cookie = f.member.cookie, ...request } = init;
  return callProject(f, `${key}/issues${path}`, cookie, request);
}

export async function createIssue(
  f: QaCaseFixture,
  key: string,
  body: Record<string, unknown>,
  cookie = f.member.cookie,
): Promise<IssueDetail> {
  const response = await callIssues(f, key, '', {
    method: 'POST',
    body,
    cookie,
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as IssueDetail;
}

export async function readIssue(
  f: QaCaseFixture,
  key: string,
  number: number,
): Promise<IssueDetail> {
  const response = await callIssues(f, key, `/${number}`);
  expect(response.status).toBe(OK);
  return (await response.json()) as IssueDetail;
}

/** 보드 한 열의 이슈 번호(rank 순) */
export async function boardColumn(
  f: QaCaseFixture,
  key: string,
  status: string,
): Promise<number[]> {
  const response = await callIssues(f, key, '/board');
  expect(response.status).toBe(OK);
  const board = (await response.json()) as {
    columns: { status: string; issues: IssueSummary[] }[];
  };
  const column = board.columns.find((item) => item.status === status);
  return column?.issues.map(({ number }) => number) ?? [];
}

export async function listNumbers(
  f: QaCaseFixture,
  key: string,
  query = '',
): Promise<number[]> {
  const response = await callIssues(f, key, query);
  expect(response.status).toBe(OK);
  const list = (await response.json()) as { items: IssueSummary[] };
  return list.items.map(({ number }) => number);
}

/** `POST <키>/issues/:number/links` */
export function addIssueLink(
  f: QaCaseFixture,
  { key, number }: { key: string; number: number },
  target: Record<string, unknown>,
  cookie = f.member.cookie,
): Promise<Response> {
  return callIssues(f, key, `/${number}/links`, {
    method: 'POST',
    body: { target },
    cookie,
  });
}

/** 잇기 응답(201)의 연결 */
export async function addedLink(response: Response): Promise<IssueLink> {
  expect(response.status).toBe(CREATED);
  return (await response.json()) as IssueLink;
}

export async function issueLinks(
  f: QaCaseFixture,
  key: string,
  number: number,
): Promise<IssueLink[]> {
  const response = await callIssues(f, key, `/${number}/links`);
  expect(response.status).toBe(OK);
  return ((await response.json()) as IssueLinkList).items;
}
