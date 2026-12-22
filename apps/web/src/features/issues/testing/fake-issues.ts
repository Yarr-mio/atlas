import type {
  IssueBoard,
  IssueLabel,
  IssueStatus,
  IssueSummary,
  MoveIssueInput,
} from '@/features/issues/board/contract';
import { BOARD_STATUSES } from '@/features/issues/lib/status';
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
const QUERY = { me: 'me', on: '1', byKey: 'key' } as const;
const ISSUES_PATH =
  /^\/workspaces\/[^/]+\/projects\/[^/]+\/issues(?:\/(board|labels|\d+))?(?:\/(move))?(?:\?(.*))?$/;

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
    priority: 'none',
    rank: String(number).padStart(RANK_WIDTH, '0'),
    version: 1,
    parent: null,
    assignees: [],
    labels: [],
    claim: null,
    stale: false,
    lastUpdate: null,
    updatedAt: UPDATED_AT,
    ...options,
  };
}

/** 가짜 서버 상태: 이슈(보드 순서는 배열 순서) · 라벨 · 다음 옮기기 실패 여부 */
export interface FakeIssues {
  issues: IssueSummary[];
  labels: IssueLabel[];
  /** 한 번 쓰이면 꺼진다 */
  failNextMove?: boolean;
  /** 목록 한 쪽 크기(더 불러오기) */
  pageSize?: number;
}

function boardOf(store: FakeIssues): IssueBoard {
  return {
    columns: BOARD_STATUSES.map((status) => ({
      status,
      items: store.issues.filter((issue) => issue.status === status),
    })),
  };
}

function matches(issue: IssueSummary, query: URLSearchParams): boolean {
  const statuses = query.getAll('status');
  const labels = query.getAll('label');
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
  return sort === QUERY.byKey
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
  const before = rest.findIndex(({ id }) => id === input.beforeId);
  const after = rest.findIndex(({ id }) => id === input.afterId);
  const at = before >= 0 ? before : after >= 0 ? after + 1 : rest.length;
  store.issues = [...rest.slice(0, at), moved, ...rest.slice(at)];
  return { body: moved };
}

/** /issues · /issues/board · /issues/labels · /issues/:n/move에 답한다. 다른 호출은 undefined */
export function replyIssues(
  store: FakeIssues,
  call: ApiCall,
): ApiReply | undefined {
  const match = ISSUES_PATH.exec(call.path);
  if (!match) {
    return undefined;
  }
  const [, sub, action, queryString] = match;
  const query = new URLSearchParams(queryString ?? '');
  if (sub === PART.board) {
    return { body: boardOf(store) };
  }
  if (sub === PART.labels) {
    return { body: { items: store.labels } };
  }
  if (action === PART.move && call.method === HttpMethod.Post) {
    return move(store, Number(sub), call.body as MoveIssueInput);
  }
  return sub === undefined ? listOf(store, query) : undefined;
}
