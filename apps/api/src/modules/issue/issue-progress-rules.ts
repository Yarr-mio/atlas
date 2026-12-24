import {
  type IssueStatus,
  IssueStatus as Status,
  PostableStatusKind,
  type PostableStatusKind as Kind,
} from '@polaris/schema';

/** 기록 종류가 바꾸는 상태(I-2): start → in_progress, done → done, 나머지는 그대로 */
export function statusAfter(kind: Kind, current: IssueStatus): IssueStatus {
  if (kind === PostableStatusKind.enum.start) {
    return Status.enum.in_progress;
  }
  if (kind === PostableStatusKind.enum.done) {
    return Status.enum.done;
  }
  return current;
}

/** 막힘 표시: blocked는 막힘 + 사유, start · progress · done은 푼다, handoff는 그대로(undefined) */
export function blockedAfter(
  kind: Kind,
  summary: string,
): { blocked: boolean; blockedReason: string | null } | undefined {
  if (kind === PostableStatusKind.enum.blocked) {
    return { blocked: true, blockedReason: summary };
  }
  return kind === PostableStatusKind.enum.handoff
    ? undefined
    : { blocked: false, blockedReason: null };
}

/** 점유 처리: start는 만들거나 넘겨받음, handoff · done은 해제, 나머지는 점유한 사람이면 연장 */
export const ClaimAction = {
  Take: 'take',
  Release: 'release',
  Extend: 'extend',
} as const;
export type ClaimAction = (typeof ClaimAction)[keyof typeof ClaimAction];

export function claimActionOf(kind: Kind): ClaimAction {
  if (kind === PostableStatusKind.enum.start) {
    return ClaimAction.Take;
  }
  return kind === PostableStatusKind.enum.handoff ||
    kind === PostableStatusKind.enum.done
    ? ClaimAction.Release
    : ClaimAction.Extend;
}

export interface StatusChange {
  from: IssueStatus;
  to: IssueStatus;
}

interface UpdateText {
  kind: Kind;
  summary: string;
  next?: string | null;
  blockers?: string | null;
  branch?: string | null;
  commitSha?: string | null;
  links: string[];
}

/** 진행 기록 행의 내용 칸. 인계 요약이 비면 다음 할 일을 쓰고, 상태가 바뀐 기록만 from · to를 남긴다 */
export function statusUpdateData(input: UpdateText, status: StatusChange) {
  return {
    kind: input.kind,
    summary: input.summary || (input.next ?? ''),
    next: input.next ?? null,
    blockers: input.blockers ?? null,
    branch: input.branch ?? null,
    commitSha: input.commitSha ?? null,
    links: [...new Set(input.links)],
    ...(status.from === status.to
      ? {}
      : { statusFrom: status.from, statusTo: status.to }),
  };
}
