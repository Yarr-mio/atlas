import { z } from 'zod';
import { DocumentContent } from './document.ts';
import {
  FIXED_DOC_NAME_MAX,
  fixedDocItem,
  ItemRef,
  LongText,
  ShortText,
} from './fixed-doc-fields.ts';

/** ERD 항목 종류(공통 개발 문서 설계 2절). anchor는 테이블 · 컬럼 */
export const ErdItemType = z.enum(['table', 'column', 'relation']);
export type ErdItemType = z.infer<typeof ErdItemType>;

export const ErdCardinality = z.enum([
  'one_to_one',
  'one_to_many',
  'many_to_many',
]);
export type ErdCardinality = z.infer<typeof ErdCardinality>;

/** 화면 · AI용 Markdown에 보이는 표기 */
export const ERD_CARDINALITY_LABEL: Readonly<Record<ErdCardinality, string>> = {
  one_to_one: '1:1',
  one_to_many: '1:N',
  many_to_many: 'N:M',
};

export const ErdOnDelete = z.enum([
  'cascade',
  'restrict',
  'set_null',
  'set_default',
  'no_action',
]);
export type ErdOnDelete = z.infer<typeof ErdOnDelete>;

const SNAKE_CASE = /^[a-z_][a-z0-9_]*$/;
const COLUMN_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const COLOR_MAX = 20;

/** 카드 위치(x · y)는 캔버스 명령이 쓰는 공통 칸이라 여기에 없다. color는 화면이 정한 색 키 */
export const TableCells = z.object({
  name: z.string().trim().max(FIXED_DOC_NAME_MAX).regex(SNAKE_CASE),
  comment: LongText.default(''),
  color: z.string().max(COLOR_MAX).nullable().default(null),
});
export type TableCells = z.infer<typeof TableCells>;

/** 컬럼. parent는 테이블, 순서는 공통 pos */
export const ColumnCells = z.object({
  parent: ItemRef,
  name: z.string().trim().max(FIXED_DOC_NAME_MAX).regex(COLUMN_NAME),
  dataType: ShortText.default('text'),
  pk: z.boolean().default(false),
  nullable: z.boolean().default(false),
  unique: z.boolean().default(false),
  defaultValue: ShortText.nullable().default(null),
  comment: LongText.default(''),
});
export type ColumnCells = z.infer<typeof ColumnCells>;

/** 관계선: 컬럼 → 컬럼. 1:N이면 from이 1(가리켜지는 키), to가 N(외래키)이고 on_delete는 to 쪽 규칙이다 */
export const RelationCells = z.object({
  from: ItemRef,
  to: ItemRef,
  cardinality: ErdCardinality.default('one_to_many'),
  onDelete: ErdOnDelete.nullable().default(null),
});
export type RelationCells = z.infer<typeof RelationCells>;

/** 캔버스 배치. 명령(setCanvasRect)이 쓴다 */
export const CanvasPlaceCells = {
  x: z.number(),
  y: z.number(),
  width: z.number().optional(),
  height: z.number().optional(),
};

export const ErdItem = z.discriminatedUnion('type', [
  fixedDocItem(ErdItemType.enum.table, TableCells.extend(CanvasPlaceCells)),
  fixedDocItem(ErdItemType.enum.column, ColumnCells),
  fixedDocItem(ErdItemType.enum.relation, RelationCells),
]);

/** ERD JSON. 저장 때 이것으로 검증한다(S-6) */
export const ErdContent = DocumentContent.extend({
  items: z.record(z.uuid(), ErdItem),
});
