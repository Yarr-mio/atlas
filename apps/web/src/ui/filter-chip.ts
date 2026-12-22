import { cx } from '@/ui/cx';
import { FOCUS_RING } from '@/ui/focus';

/** 필터 칩(개발 문서 트리 필터 D04 · 이슈 필터 G06): 고른(적용 중인) 칩은 파란 테두리 */
export function filterChipClass(active: boolean): string {
  return cx(
    FOCUS_RING,
    'inline-flex h-6 items-center gap-0.5 rounded-full border px-2 text-caption [&_svg]:size-3',
    active
      ? 'border-border-accent bg-accent-subtle font-medium text-text-accent'
      : 'border-border-subtle text-text-secondary hover:bg-surface-hover',
  );
}

/** 필터 팝오버 안 묶음 제목 */
export const FILTER_SECTION_CLASS =
  'px-2 pt-2 pb-1 text-caption font-medium text-text-tertiary';
