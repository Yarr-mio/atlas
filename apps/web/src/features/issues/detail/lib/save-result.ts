import { ErrorCode, IssueDetail } from '@polaris/schema';
import { ApiError, errorMessage } from '@/shared/api-client';

const SAVE_FAILED = '저장하지 못했습니다. 다시 시도해 주세요.';

/** 고치기 결과: 됐다 · 다른 사람이 먼저 바꿨다(지금 값) · 실패(문구) */
export type SaveResult =
  | { kind: 'saved'; detail: IssueDetail }
  | { kind: 'conflict'; current: IssueDetail }
  | { kind: 'failed'; message: string };

export const SaveResultKind = {
  Saved: 'saved',
  Conflict: 'conflict',
  Failed: 'failed',
} as const;

/** PATCH 실패 → 결과. 409 version 충돌이면 problem의 지금 값을 읽는다 */
export function failedSave(cause: unknown): SaveResult {
  if (
    cause instanceof ApiError &&
    cause.code === ErrorCode.IssueVersionConflict
  ) {
    const current = IssueDetail.safeParse(cause.current);
    if (current.success) {
      return { kind: SaveResultKind.Conflict, current: current.data };
    }
  }
  return {
    kind: SaveResultKind.Failed,
    message: errorMessage(cause, SAVE_FAILED),
  };
}
