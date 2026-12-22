import { PostableStatusKind, StatusUpdateKind } from '@polaris/schema';
import type { BadgeTone } from '@/ui';

/** 타임라인 칩 색 */
export const KIND_TONE: Readonly<Record<StatusUpdateKind, BadgeTone>> = {
  [StatusUpdateKind.enum.start]: 'info',
  [StatusUpdateKind.enum.progress]: 'info',
  [StatusUpdateKind.enum.blocked]: 'danger',
  [StatusUpdateKind.enum.handoff]: 'review',
  [StatusUpdateKind.enum.done]: 'success',
  [StatusUpdateKind.enum.system]: 'neutral',
};

/** 인계 창 값 → 기록 입력. 비운 칸은 보내지 않는다 */
export interface HandoffForm {
  next: string;
  caution: string;
  commitSha: string;
  doc: string;
  /** 담당 바꾸기. 비면 바꾸지 않음 */
  assigneeId: string;
}

export const EMPTY_HANDOFF: HandoffForm = {
  next: '',
  caution: '',
  commitSha: '',
  doc: '',
  assigneeId: '',
};

function orNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function canSubmitHandoff(form: HandoffForm): boolean {
  return form.next.trim() !== '';
}

export function handoffInput(form: HandoffForm) {
  const doc = orNull(form.doc);
  return {
    kind: PostableStatusKind.enum.handoff,
    next: form.next.trim(),
    blockers: orNull(form.caution),
    commitSha: orNull(form.commitSha),
    links: doc === null ? [] : [doc],
    ...(form.assigneeId === '' ? {} : { assigneeIds: [form.assigneeId] }),
  };
}
