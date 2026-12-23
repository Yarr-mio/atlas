import {
  type CreateIssueInput,
  type CreateLabelInput,
  type IssueDetail,
  type Label,
  issueKey,
  IssueStatus,
  ISSUE_PRIORITY_DEFAULT,
  ISSUE_STATUS_DEFAULT,
} from '@polaris/schema';
import { HttpStatus } from '@/shared/api-client';
import type { FakePerson } from '@/shared/testing/fake-comments';
import {
  type FakeIssueDetail,
  fakeIssueDetail,
  replyIssueDetail,
} from '@/shared/testing/fake-issue-detail';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const ISSUES_PATH =
  /^\/workspaces\/[^/]+\/projects\/([^/]+)\/(issues|labels)(?:\/(\d+))?(?:\?.*)?$/;
const MEMBERS_PATH = /^\/workspaces\/[^/]+\/members$/;
const BOARD_PATH =
  /^\/workspaces\/[^/]+\/projects\/[^/]+\/issues\/board(?:\?.*)?$/;
const CREATED = 201;
const RESOURCE = { issues: 'issues', labels: 'labels' } as const;
const AT = '2026-12-23T00:00:00.000Z';
/** 이슈를 만든 사람 · 댓글을 쓰는 사람(FakeShell me에 같은 id를 주면 내 댓글이 된다) */
export const FAKE_ISSUE_ME = {
  userId: '0193a000-0000-7000-8000-0000000000e1',
  name: '민석',
};
const ME = FAKE_ISSUE_ME;

/** 이슈 API 한 프로젝트 분량의 메모리 저장소. 만든 이슈와 받은 요청 본문이 쌓인다 */
export interface FakeIssues {
  issues: IssueDetail[];
  created: CreateIssueInput[];
  labels: Label[];
  members: FakePerson[];
  /** 상세(고치기 · 타임라인 · 댓글 · 연결) */
  detail: FakeIssueDetail;
}

export function fakeIssues(): FakeIssues {
  const labels: Label[] = [];
  return {
    issues: [],
    created: [],
    labels,
    members: [],
    detail: fakeIssueDetail(ME, labels),
  };
}

function replyLabels(store: FakeIssues, call: ApiCall): ApiReply {
  if (call.method !== HttpMethod.Post) {
    return { body: { items: store.labels } };
  }
  const input = call.body as CreateLabelInput;
  const label: Label = {
    id: crypto.randomUUID(),
    name: input.name,
    color: input.color ?? 'neutral',
  };
  store.labels.push(label);
  return { status: CREATED, body: label };
}

function replyMembers(store: FakeIssues): ApiReply {
  return {
    body: {
      items: store.members.map(({ id, name, email }) => ({
        userId: id,
        name,
        email,
        avatarUrl: null,
        role: 'member',
      })),
    },
  };
}

/** 테스트가 미리 넣는 이슈(만들기와 같은 값) */
export function seedIssue(
  store: FakeIssues,
  projectKey: string,
  body: CreateIssueInput,
): IssueDetail {
  return addIssue(store, projectKey, body);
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

/** 팀원 · 이슈 목록 · 만들기 · 상세(고치기 · 타임라인 · 댓글 · 연결) · 라벨에 답한다. 그 밖은 undefined */
export function replyIssues(
  store: FakeIssues,
  call: ApiCall,
): ApiReply | undefined {
  if (MEMBERS_PATH.test(call.path)) {
    return replyMembers(store);
  }
  if (BOARD_PATH.test(call.path)) {
    return {
      body: {
        columns: IssueStatus.options.map((status) => ({
          status,
          issues: store.issues.filter((issue) => issue.status === status),
        })),
      },
    };
  }
  const detail = replyIssueDetail(store.issues, store.detail, call);
  if (detail) {
    return detail;
  }
  const [, projectKey = '', resource, number] =
    ISSUES_PATH.exec(call.path) ?? [];
  if (resource === RESOURCE.labels) {
    return replyLabels(store, call);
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
