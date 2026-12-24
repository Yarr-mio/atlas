import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 누르면 바뀌거나 목록이 열리는 표 칸의 단추 */
export const CELL_BUTTON_CLASS = cx(
  'flex h-7 w-full min-w-0 items-center truncate rounded-sm px-1 text-left hover:bg-surface-hover',
  FOCUS_RING,
);

/** 값이 없는 칸 */
export const EMPTY_CELL = '—';
