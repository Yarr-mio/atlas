import { type DocumentContent, ERD_CARDINALITY_LABEL } from '@polaris/schema';
import { erdColumnName } from './erd-anchors.ts';
import { relationsByForeignKey } from './erd-foreign-keys.ts';
import { type ErdColumnView, erdOf, type ErdRelationView } from './erd-view.ts';
import { live } from './fixed-doc-items.ts';
import {
  anchorComment,
  labelled,
  oneLine,
  parts,
  type RenderSection,
} from './fixed-doc-markdown.ts';

/** relations는 이 컬럼이 외래키인 관계선 */
function columnLine(
  column: ErdColumnView,
  relations: readonly ErdRelationView[],
  names: ReadonlyMap<string, string>,
): string {
  const targets = relations.map(
    ({ from, cardinality, onDelete }) =>
      `→ ${names.get(from) ?? ''} (${parts(ERD_CARDINALITY_LABEL[cardinality], labelled('on_delete', onDelete))})`,
  );
  const text = parts(
    `${column.name}: ${column.dataType}`,
    column.pk ? 'PK' : null,
    column.nullable ? 'nullable' : null,
    column.unique ? 'unique' : null,
    labelled('기본값', column.defaultValue),
    ...targets,
    column.comment,
  );
  return `- ${text} ${anchorComment(column.id)}`;
}

/** 테이블 하나가 절 하나, 컬럼은 그 안의 줄(컬럼도 anchor 주석) */
export function erdSections({ items }: DocumentContent): RenderSection[] {
  const { tables, relations } = erdOf(items);
  const foreignKeys = relationsByForeignKey(relations);
  const alive = live(tables);
  const names = new Map(
    alive.flatMap((table) =>
      live(table.columns).map(
        (column) =>
          [column.id, erdColumnName(table.name, column.name)] as const,
      ),
    ),
  );
  return alive.map((table) => ({
    itemKey: table.id,
    name: table.name,
    table: table.name,
    lines: [
      oneLine(table.comment),
      ...live(table.columns).map((column) =>
        columnLine(column, foreignKeys.get(column.id) ?? [], names),
      ),
    ],
  }));
}
