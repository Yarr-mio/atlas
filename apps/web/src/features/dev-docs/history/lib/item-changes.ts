import { ItemChangeKind } from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export const ITEM_CHANGE_LABEL: Readonly<Record<ItemChangeKind, string>> = {
  added: '추가',
  updated: '변경',
  moved: '이동',
  deleted: '삭제',
  restored: '복원',
};

export const ITEM_CHANGE_TONE: Readonly<Record<ItemChangeKind, BadgeTone>> = {
  [ItemChangeKind.enum.added]: 'success',
  [ItemChangeKind.enum.updated]: 'info',
  [ItemChangeKind.enum.moved]: 'info',
  [ItemChangeKind.enum.deleted]: 'danger',
  [ItemChangeKind.enum.restored]: 'success',
};
