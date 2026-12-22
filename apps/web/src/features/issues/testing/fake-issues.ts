import {
  ISSUE_STATUSES,
  type IssueBoard,
  type IssueStatus,
  type IssueSummary,
  type Label,
  type MoveIssueInput,
} from '@/features/issues/board/contract';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const PROJECT_KEY = 'ATLAS';
const UPDATED_AT = '2026-12-22T03:00:00.000Z';
const CONFLICT = 409;
const RANK_WIDTH = 4;
const SERVER_ERROR = 500;
/** 경로 칸 · 검색 값(가짜 서버가 읽는 것) */
const PART = { board: 'board', labels: 'labels', move: 'move' } as const;
const LIST_SEPARATOR = ',';
const QUERY = { me: 'me', on: 'true', byNumber: 'number' } as const;
const ISSUES_PATH =
  /^\/workspaces\/[^/]+\/projects\/[^/]+\/(issues|labels)(?:\/(board|\d+))?(?:\/(move))?(?:\?(.*))?$/;

export const MINSEOK = {
  userId: '0193a000-0000-7000-8000-0000000000e1',
  name: '민석',
};
export const JIEUN = { userId: crypto.randomUUID(), name: '지은' };

/** 가짜 이슈 하나. 번호가 키(ATLAS-n) */
export function fakeIssue(
  number: number,
  status: IssueStatus,
  options: Partial<IssueSummary> = {},
): IssueSummary {
  return {
    id: crypto.randomUUID(),
    number,
    key: `${PROJECT_KEY}-${number}`,
    title: `이슈 ${number}`,
    status,
    blocked: false,
    blockedReason: null,
    priority: 'medium',
    rank: String(number).padStart(RANK_WIDTH, '0'),
    version: 1,
    parent: null,
    assignees: [],
    labels: [],
    claim: null,
    stale: false,
    lastUpdate: null,
    statusChangedAt: UPDATED_AT,
    updatedAt: UPDATED_AT,
    ...options,
  };
}

/** 가짜 서버 상태: 이슈(보드 순서는 배열 순서) · 라벨 · 다음 옮기기 실패 여부 */
export interface FakeIssues {
  issues: IssueSummary[];
  labels: Label[];
  /** 한 번 쓰이면 꺼진다 */
  failNextMove?: boolean;
  /** 목록 한 쪽 크기(더 불러오기) */
  pageSize?: number;
}

function boardOf(store: FakeIssues): IssueBoard {
  return {
    columns: ISSUE_STATUSES.map((status) => ({
      status,
      issues: store.issues.filter((issue) => issue.status === status),
    })),
  };
}

function matches(issue: IssueSummary, query: URLSearchParams): boolean {
  const listOf = (key: string) =>
    (query.get(key) ?? '').split(LIST_SEPARATOR).filter(Boolean);
  const statuses = listOf('status');
  const labels = listOf('label');
  const mine = query.get('assignee') === QUERY.me;
  return (
    (statuses.length === 0 || statuses.includes(issue.status)) &&
    (labels.length === 0 ||
      issue.labels.some(({ id }) => labels.includes(id))) &&
    (!mine ||
      issue.assignees.some(({ userId }) => userId === MINSEOK.userId)) &&
    (query.get('blocked') !== QUERY.on || issue.blocked) &&
    (query.get('stale') !== QUERY.on || issue.stale)
  );
}

function sorted(items: IssueSummary[], sort: string | null): IssueSummary[] {
  return sort === QUERY.byNumber
    ? [...items].sort((a, b) => a.number - b.number)
    : items;
}

function listOf(store: FakeIssues, query: URLSearchParams): ApiReply {
  const size = store.pageSize ?? store.issues.length;
  const start = Number(query.get('cursor') ?? 0);
  const all = sorted(
    store.issues.filter((issue) => matches(issue, query)),
    query.get('sort'),
  );
  const end = start + size;
  return {
    body: {
      items: all.slice(start, end),
      nextCursor: end < all.length ? String(end) : null,
    },
  };
}

function move(store: FakeIssues, number: number, input: MoveIssueInput) {
  if (store.failNextMove) {
    store.failNextMove = false;
    return { status: SERVER_ERROR, body: { code: 'internal' } };
  }
  const issue = store.issues.find((item) => item.number === number);
  if (!issue) {
    return { status: CONFLICT, body: { code: 'issue.version_conflict' } };
  }
  const moved = { ...issue, status: input.status, version: issue.version + 1 };
  const rest = store.issues.filter((item) => item.id !== issue.id);
  const before = rest.findIndex(({ number: n }) => n === input.beforeNumber);
  const after = rest.findIndex(({ number: n }) => n === input.afterNumber);
  const at = before >= 0 ? before : after >= 0 ? after + 1 : rest.length;
  store.issues = [...rest.slice(0, at), moved, ...rest.slice(at)];
  return { body: moved };
}

/** /issues · /issues/board · /labels · /issues/:n/move에 답한다. 다른 호출은 undefined */
export function replyIssues(
  store: FakeIssues,
  call: ApiCall,
): ApiReply | undefined {
  const match = ISSUES_PATH.exec(call.path);
  if (!match) {
    return undefined;
  }
  const [, resource, sub, action, queryString] = match;
  const query = new URLSearchParams(queryString ?? '');
  if (resource === PART.labels) {
    return { body: { items: store.labels } };
  }
  if (sub === PART.board) {
    return { body: boardOf(store) };
  }
  if (action === PART.move && call.method === HttpMethod.Post) {
    return move(store, Number(sub), call.body as MoveIssueInput);
  }
  return sub === undefined ? listOf(store, query) : undefined;
}
