import {
  type CreateIssueInput,
  type IssueDetail,
  issueKey,
  ISSUE_PRIORITY_DEFAULT,
  ISSUE_STATUS_DEFAULT,
} from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const ISSUES_PATH =
  /^\/workspaces\/[^/]+\/projects\/([^/]+)\/(issues|labels)(?:\/(\d+))?(?:\?.*)?$/;
const MEMBERS_PATH = /^\/workspaces\/[^/]+\/members$/;
const CREATED = 201;
const RESOURCE = { issues: 'issues', labels: 'labels' } as const;
const AT = '2026-12-23T00:00:00.000Z';
const ME = { userId: '0193a000-0000-7000-8000-0000000000e1', name: '민석' };

/** 이슈 API 한 프로젝트 분량의 메모리 저장소. 만든 이슈와 받은 요청 본문이 쌓인다 */
export interface FakeIssues {
  issues: IssueDetail[];
  created: CreateIssueInput[];
}

export function fakeIssues(): FakeIssues {
  return { issues: [], created: [] };
}

function addIssue(
  store: FakeIssues,
  projectKey: string,
  body: CreateIssueInput,
): IssueDetail {
  const number = store.issues.length + 1;
  const issue: IssueDetail = {
    id: crypto.randomUUID(),
    number,
    key: issueKey(projectKey, number),
    title: body.title,
    status: body.status ?? ISSUE_STATUS_DEFAULT,
    blocked: false,
    blockedReason: null,
    priority: body.priority ?? ISSUE_PRIORITY_DEFAULT,
    rank: `a${number}`,
    version: 1,
    parent: null,
    assignees: [],
    labels: [],
    claim: null,
    stale: false,
    lastUpdate: null,
    statusChangedAt: AT,
    updatedAt: AT,
    bodyMd: body.bodyMd ?? '',
    children: [],
    createdBy: ME,
    createdAt: AT,
  };
  store.created.push(body);
  store.issues.push(issue);
  return issue;
}

function replyIssue(store: FakeIssues, number: string): ApiReply {
  const found = store.issues.find((issue) => issue.number === Number(number));
  return found
    ? { body: found }
    : { status: HttpStatus.NotFound, body: { code: 'request.not_found' } };
}

/** 팀원 · 이슈 목록 · 만들기 · 상세 · 라벨 목록에 답한다. 그 밖은 undefined */
export function replyIssues(
  store: FakeIssues,
  call: ApiCall,
): ApiReply | undefined {
  if (MEMBERS_PATH.test(call.path)) {
    return { body: { items: [] } };
  }
  const [, projectKey = '', resource, number] =
    ISSUES_PATH.exec(call.path) ?? [];
  if (resource === RESOURCE.labels) {
    return { body: { items: [] } };
  }
  if (resource !== RESOURCE.issues) {
    return undefined;
  }
  if (call.method === HttpMethod.Post) {
    return {
      status: CREATED,
      body: addIssue(store, projectKey, call.body as CreateIssueInput),
    };
  }
  return number === undefined
    ? { body: { items: store.issues, nextCursor: null } }
    : replyIssue(store, number);
}
