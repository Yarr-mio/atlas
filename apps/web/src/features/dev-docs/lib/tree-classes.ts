import { cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** 사이드바 개발 트리 한 줄 모양(공통 문서 묶음 · 브랜치 폴더가 같이 쓴다) */
export const TREE_ROW_CLASS =
  'flex h-8 items-center gap-2 rounded-control px-2 text-body text-text outline-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-icon';
export const TREE_ACTION_CLASS = cx(
  TREE_ROW_CLASS,
  FOCUS_RING,
  'w-full text-left hover:bg-surface-hover',
);
export const TREE_DOC_CLASS = cx(
  TREE_ROW_CLASS,
  FOCUS_RING,
  '[&:not([aria-current=page])]:hover:bg-surface-hover aria-[current=page]:bg-surface-selected aria-[current=page]:font-medium aria-[current=page]:text-text-accent',
);
export const TREE_HEAD_CLASS =
  'flex h-7 items-center gap-2 px-2 text-caption font-medium text-text-tertiary [&_svg]:size-3.5 [&_svg]:shrink-0';
/** 트리 한 단계 들여쓰기 */
export const TREE_INDENT = {
  folder: 'pl-2',
  category: 'pl-6',
  doc: 'pl-10',
} as const;
