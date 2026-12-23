import { DevDocStatus } from '@polaris/schema';
import {
  type DevDocRowView,
  DevDocRowState,
} from '@/editors/links/dev/lib/dev-doc-rows';
import {
  DEV_DOC_STATUS_LABEL,
  DEV_DOC_STATUS_TONE,
} from '@/shared/dev-doc-status';
import type { BadgeTone } from '@/ui';

export const NO_STATUS_LABEL = '상태 없음';
export const DELETED_DOC_LABEL = '대상 삭제됨';
const NO_STATUS_TONE: BadgeTone = 'neutral';

export interface StatusBadge {
  readonly label: string;
  readonly tone: BadgeTone;
}

/** 상태 배지 글 · 색. 상태를 비운 문서는 "상태 없음" */
export function statusBadge(status: DevDocStatus | null): StatusBadge {
  return status === null
    ? { label: NO_STATUS_LABEL, tone: NO_STATUS_TONE }
    : {
        label: DEV_DOC_STATUS_LABEL[status],
        tone: DEV_DOC_STATUS_TONE[status],
      };
}

export interface StatusChip extends StatusBadge {
  readonly count: number;
}

/** 상태별 개수 칩(AC-CD-12): 할 일 → 진행 중 → 완료 → 상태 없음 → 대상 삭제됨. 0개는 뺀다 */
export function statusChips(
  rows: readonly Pick<DevDocRowView, 'state' | 'status'>[],
): StatusChip[] {
  const live = rows.filter(({ state }) => state === DevDocRowState.Live);
  const deleted = rows.filter(({ state }) => state === DevDocRowState.Deleted);
  return [
    ...[...DevDocStatus.options, null].map((status) => ({
      ...statusBadge(status),
      count: live.filter((row) => row.status === status).length,
    })),
    {
      label: DELETED_DOC_LABEL,
      tone: NO_STATUS_TONE,
      count: deleted.length,
    },
  ].filter(({ count }) => count > 0);
}
