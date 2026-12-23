import {
  QaTcColumnKind,
  QaTcColumnType,
  QaTcOperationType,
  qaTcDefaultOptions,
  type QaTcContent,
  type QaTcOperation,
  type QaTcSheet,
} from '@polaris/schema';

type OperationOf<T extends QaTcOperation['type']> = Extract<
  QaTcOperation,
  { type: T }
>;

export function applyColumnType(
  column: QaTcSheet['columns'][number],
  columnType: OperationOf<
    typeof QaTcOperationType.set_column_type
  >['columnType'],
): void {
  column.type = columnType;
  const options = qaTcDefaultOptions(columnType);
  if (options.length > 0) {
    column.options = [...options];
  } else {
    delete column.options;
  }
  if (columnType === QaTcColumnType.status) {
    delete column.kind;
  }
}

export function applyRowLinks(
  content: QaTcContent,
  operation: OperationOf<typeof QaTcOperationType.set_row_links>,
  rowOf: (sheet: QaTcSheet, rowId: string) => QaTcSheet['rows'][number],
  sheetOf: (content: QaTcContent, sheetId: string) => QaTcSheet,
): void {
  const row = rowOf(sheetOf(content, operation.sheetId), operation.rowId);
  if (operation.links.length > 0) {
    row.links = [...operation.links];
  } else {
    delete row.links;
  }
}

export function typedColumn(
  operation: OperationOf<typeof QaTcOperationType.add_column>,
) {
  const type =
    operation.columnType ??
    (operation.kind === QaTcColumnKind.envResult
      ? QaTcColumnType.status
      : QaTcColumnType.text);
  const options = qaTcDefaultOptions(type);
  return {
    id: operation.columnId,
    label: operation.label ?? '',
    title: operation.title ?? '',
    type,
    ...(options.length > 0 ? { options: [...options] } : {}),
    ...(operation.kind ? { kind: operation.kind } : {}),
  };
}
