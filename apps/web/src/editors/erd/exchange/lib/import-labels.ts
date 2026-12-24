import {
  ERD_ORDER_FIELD,
  type ErdImportChange,
  ErdImportChangeKind,
} from '@polaris/doc-model';
import { ErdItemType } from '@polaris/schema';
import type { BadgeTone } from '@/ui';

export const CHANGE_LABEL: Readonly<Record<ErdImportChangeKind, string>> = {
  added: '추가',
  updated: '변경',
  deleted: '삭제',
};
export const CHANGE_TONE: Readonly<Record<ErdImportChangeKind, BadgeTone>> = {
  added: 'success',
  updated: 'warning',
  deleted: 'danger',
};
export const CHANGE_KINDS = Object.values(ErdImportChangeKind);

export const ITEM_LABEL: Readonly<Record<ErdItemType, string>> = {
  table: '테이블',
  column: '컬럼',
  relation: '관계선',
};

const FIELD_LABEL: ReadonlyMap<string, string> = new Map([
  ['comment', '주석'],
  ['dataType', '타입'],
  ['pk', 'PK'],
  ['nullable', 'NULL'],
  ['unique', 'UNIQUE'],
  ['defaultValue', '기본값'],
  ['cardinality', '관계'],
  ['onDelete', 'on_delete'],
  ['from', '방향'],
  ['to', '방향'],
  [ERD_ORDER_FIELD, '컬럼 순서'],
]);

/** 바뀐 칸 이름들: `타입 · PK` */
export const fieldsText = ({ fields }: ErdImportChange) =>
  [...new Set(fields.map((field) => FIELD_LABEL.get(field) ?? field))].join(
    ' · ',
  );
