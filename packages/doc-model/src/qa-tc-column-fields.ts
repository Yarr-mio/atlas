import {
  QaTcColumnKind,
  QaTcColumnType,
  qaTcDefaultOptions,
  type QaTcColumnType as QaTcColumnTypeName,
  type QaTcOption,
} from '@polaris/schema';
import { QaTcItemType, QaTcKey } from './qa-tc-structure.ts';

export function qaTcColumnFields(
  sheetId: string,
  column: {
    label: string;
    title: string;
    kind?: string;
    type?: string;
    options?: readonly QaTcOption[];
  },
) {
  const type =
    column.type ??
    (column.kind === QaTcColumnKind.envResult
      ? QaTcColumnType.status
      : QaTcColumnType.text);
  const options =
    column.options ?? qaTcDefaultOptions(type as QaTcColumnTypeName);
  return {
    [QaTcKey.Type]: QaTcItemType.column,
    [QaTcKey.Sheet]: sheetId,
    [QaTcKey.Label]: column.label,
    [QaTcKey.Title]: column.title,
    [QaTcKey.TypeName]: type,
    ...(options.length > 0
      ? { [QaTcKey.Options]: JSON.stringify(options) }
      : {}),
    ...(column.kind === QaTcColumnKind.envResult
      ? { [QaTcKey.Kind]: column.kind }
      : {}),
  };
}

export function qaTcRowFields(sheetId: string, name: string) {
  return {
    [QaTcKey.Type]: QaTcItemType.row,
    [QaTcKey.Sheet]: sheetId,
    [QaTcKey.Name]: name,
    [QaTcKey.Result]: null,
    [QaTcKey.Note]: '',
  };
}
