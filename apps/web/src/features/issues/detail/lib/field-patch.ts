import type { IssueDetail, UpdateIssueInput } from '@polaris/schema';

export type IssuePatch = Omit<UpdateIssueInput, 'version'>;

/**
 * 속성 한 칸의 바꾸려는 뜻: 지금 이슈 값을 받아 보낼 패치를 만든다. 충돌이면 서버의 지금 값으로 다시 만들어
 * 보내므로, 목록 칸(담당 · 라벨)은 "이것을 더하기 · 빼기"로 적어 남이 방금 바꾼 것을 지우지 않는다
 */
export type FieldPatch = (issue: IssueDetail) => IssuePatch;

/** 목록에 하나 더하기(이미 있으면 그대로) */
export function withItem(items: readonly string[], id: string): string[] {
  return items.includes(id) ? [...items] : [...items, id];
}

/** 목록에서 하나 빼기 */
export function withoutItem(items: readonly string[], id: string): string[] {
  return items.filter((item) => item !== id);
}

const assigneeIds = (issue: IssueDetail) =>
  issue.assignees.map(({ userId }) => userId);
const labelIds = (issue: IssueDetail) => issue.labels.map(({ id }) => id);

/** 담당 더하기 · 빼기 */
export function assigneeChange(userId: string, add: boolean): FieldPatch {
  return (issue) => ({
    assigneeIds: add
      ? withItem(assigneeIds(issue), userId)
      : withoutItem(assigneeIds(issue), userId),
  });
}

/** 라벨 붙이기 · 떼기 */
export function labelChange(labelId: string, add: boolean): FieldPatch {
  return (issue) => ({
    labelIds: add
      ? withItem(labelIds(issue), labelId)
      : withoutItem(labelIds(issue), labelId),
  });
}

/** 값 하나만 바꾸는 칸(상태 · 우선순위 · 막힘 · 상위): 지금 값과 상관없이 같은 패치 */
export function fixedPatch(patch: IssuePatch): FieldPatch {
  return () => patch;
}
