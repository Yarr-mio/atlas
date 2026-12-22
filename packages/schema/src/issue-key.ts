import { PROJECT_KEY_PATTERN } from './project.ts';

/**
 * 라우트 · 주소 검색 값이 쓰는 가벼운 이슈 값(Zod 없음). 첫 화면 JS에 issue.ts 전체가 들지 않게 따로 둔다.
 * issue.ts의 Zod enum은 이 목록으로 만든다
 */
export const ISSUE_STATUS_VALUES = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'done',
  'canceled',
] as const;

/** 목록 정렬 값(보드는 rank 고정) */
export const ISSUE_SORT_VALUES = [
  'updated',
  'created',
  'priority',
  'number',
] as const;

/** 목록 담당 필터의 "나" */
export const ISSUE_ASSIGNEE_ME = 'me';

/** 목록 담당 필터의 "담당 없음" */
export const ISSUE_ASSIGNEE_NONE = 'none';

/** 이슈 번호 상한(Postgres int). 넘는 번호는 400 */
export const ISSUE_NUMBER_MAX = 2_147_483_647;

const KEY_SEPARATOR = '-';
const ISSUE_KEY_PATTERN = new RegExp(
  `^(?<projectKey>${PROJECT_KEY_PATTERN.source.slice(1, -1)})${KEY_SEPARATOR}(?<number>[1-9][0-9]*)$`,
);

/** 화면 · 주소 표기 `ATLAS-21`(I-6) */
export function issueKey(projectKey: string, number: number): string {
  return `${projectKey}${KEY_SEPARATOR}${number}`;
}

export interface ParsedIssueKey {
  projectKey: string;
  number: number;
}

/** `ATLAS-21` → { projectKey, number }. 형식이 틀리거나 번호가 상한을 넘으면 null */
export function parseIssueKey(key: string): ParsedIssueKey | null {
  const groups = ISSUE_KEY_PATTERN.exec(key.trim())?.groups;
  if (!groups) {
    return null;
  }
  const number = Number(groups['number']);
  return Number.isSafeInteger(number) && number <= ISSUE_NUMBER_MAX
    ? { projectKey: groups['projectKey'] ?? '', number }
    : null;
}
