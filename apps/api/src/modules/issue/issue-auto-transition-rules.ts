import {
  type IssueStatus,
  IssueStatus as Status,
  type PullRequestState,
  PullRequestState as State,
} from '@polaris/schema';

/** 자동 전환이 옮겨 갈 수 있는 상태 */
export type AutoTransitionTarget = Extract<
  IssueStatus,
  'in_progress' | 'in_review' | 'done'
>;

/** 자동 전환이 앞으로만 가는 순서(I-8). 취소는 이 길에 없다 */
const FORWARD: readonly IssueStatus[] = [
  Status.enum.backlog,
  Status.enum.todo,
  Status.enum.in_progress,
  Status.enum.in_review,
  Status.enum.done,
];
/** 사람이 끝낸 이슈는 건드리지 않는다 */
const ENDED: ReadonlySet<IssueStatus> = new Set([
  Status.enum.done,
  Status.enum.canceled,
]);

/** 지금 상태에서 target으로 자동 전환해도 되는지. 뒤로 가거나 끝난 이슈면 false */
export function canAdvance(
  current: IssueStatus,
  target: AutoTransitionTarget,
): boolean {
  return (
    !ENDED.has(current) && FORWARD.indexOf(target) > FORWARD.indexOf(current)
  );
}

/**
 * 연결된 PR이 모두 머지됐는지. 상태를 모르는 PR(null, 이어지지 않은 레포)이나 머지 없이 닫힌 PR이 하나라도 있으면
 * 다 끝났다고 볼 수 없어 false
 */
export function allMerged(
  states: readonly (PullRequestState | null)[],
): boolean {
  return (
    states.length > 0 && states.every((state) => state === State.enum.merged)
  );
}
