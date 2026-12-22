import type { IssueStatus } from '@/features/issues/board/contract';
import type { BadgeTone } from '@/ui';

/** 보드 열(E01): canceled는 열이 없다(목록에서 상태 필터로 본다) */
export const BOARD_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'done',
] as const satisfies readonly IssueStatus[];

/** 상태 배지 · 열 머리 점 색(E01 · E02) */
export const ISSUE_STATUS_TONE: Readonly<Record<IssueStatus, BadgeTone>> = {
  backlog: 'neutral',
  todo: 'neutral',
  in_progress: 'info',
  in_review: 'review',
  done: 'success',
  canceled: 'neutral',
};
