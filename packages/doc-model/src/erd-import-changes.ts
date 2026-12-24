import type { ErdItemType } from '@polaris/schema';
import type { ItemFields } from './structure.ts';

export const ErdImportChangeKind = {
  Added: 'added',
  Updated: 'updated',
  Deleted: 'deleted',
} as const;
export type ErdImportChangeKind =
  (typeof ErdImportChangeKind)[keyof typeof ErdImportChangeKind];

/** 컬럼 순서가 바뀐 테이블의 바뀐 칸 이름 */
export const ERD_ORDER_FIELD = 'order';

/** 반영하면 생기는 변경 하나 */
export interface ErdImportChange {
  readonly kind: ErdImportChangeKind;
  readonly type: ErdItemType;
  readonly id: string;
  /** `saved_posting` · `saved_posting.user_id` · `user.id → saved_posting.user_id` */
  readonly name: string;
  /** 추가: 모든 칸, 변경: 바뀐 칸만, 삭제: 빈 것 */
  readonly cells: ItemFields;
  /** 바뀐 칸 이름(변경만) */
  readonly fields: readonly string[];
}

const { Added, Updated, Deleted } = ErdImportChangeKind;

/** 바뀌는 항목 */
export type ErdImportTarget = Pick<ErdImportChange, 'type' | 'id' | 'name'>;

export const added = (
  target: ErdImportTarget,
  cells: ItemFields,
): ErdImportChange => ({
  ...target,
  kind: Added,
  cells,
  fields: [],
});

export const deleted = (target: ErdImportTarget): ErdImportChange => ({
  ...target,
  kind: Deleted,
  cells: {},
  fields: [],
});

/** 달라진 칸만 담은 변경. 같으면 없다 */
export function updated(
  target: ErdImportTarget,
  before: object,
  after: ItemFields,
  extra: readonly string[] = [],
): ErdImportChange[] {
  const current = before as ItemFields;
  const cells = Object.fromEntries(
    Object.entries(after).filter(([key, value]) => current[key] !== value),
  );
  const fields = [...Object.keys(cells), ...extra];
  return fields.length === 0
    ? []
    : [{ ...target, kind: Updated, cells, fields }];
}
