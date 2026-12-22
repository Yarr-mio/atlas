import { z } from 'zod';
import {
  QA_TC_CELL_MAX,
  QA_TC_COLUMN_LIMIT,
  QA_TC_LABEL_MAX,
  QA_TC_NAME_MAX,
  QA_TC_NOTE_MAX,
  QA_TC_OPERATION_LIMIT,
  QA_TC_ROW_LIMIT,
  QA_TC_TITLE_MAX,
  QaTcResult,
} from './qa-tc.ts';
import { QA_TC_LOCK_TOKEN_MAX } from './qa-tc-lock.ts';
import { QaTcColumnKind } from './qa-tc-env.ts';
import {
  QA_TC_OPTION_LIMIT,
  QaTcColumnTypeName,
  QaTcOption,
  QaTcRowLinks,
} from './qa-tc-column.ts';

const Id = z.uuid();
const Name = z.string().max(QA_TC_NAME_MAX);
const Title = z.string().max(QA_TC_TITLE_MAX);
const Label = z.string().max(QA_TC_LABEL_MAX);
const CellText = z.string().max(QA_TC_CELL_MAX);
const NoteText = z.string().max(QA_TC_NOTE_MAX);
const sheetRef = { sheetId: Id };

export const QaTcOperationType = {
  set_cell: 'set_cell',
  set_result: 'set_result',
  set_note: 'set_note',
  add_row: 'add_row',
  delete_row: 'delete_row',
  rename_row: 'rename_row',
  add_column: 'add_column',
  delete_column: 'delete_column',
  convert_column: 'convert_column',
  move_row: 'move_row',
  set_column_label: 'set_column_label',
  set_column_title: 'set_column_title',
  set_column_type: 'set_column_type',
  set_column_options: 'set_column_options',
  set_row_links: 'set_row_links',
  add_sheet: 'add_sheet',
  delete_sheet: 'delete_sheet',
  rename_sheet: 'rename_sheet',
} as const;

const ColumnInput = z.object({
  id: Id,
  label: Label,
  title: Title,
  kind: z.literal(QaTcColumnKind.envResult).optional(),
  type: QaTcColumnTypeName.optional(),
});

export const QaTcOperation = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(QaTcOperationType.set_cell),
    ...sheetRef,
    rowId: Id,
    columnId: Id,
    value: CellText,
  }),
  z.object({
    type: z.literal(QaTcOperationType.set_result),
    ...sheetRef,
    rowId: Id,
    result: QaTcResult.nullable(),
  }),
  z.object({
    type: z.literal(QaTcOperationType.set_note),
    ...sheetRef,
    rowId: Id,
    note: NoteText,
  }),
  z.object({
    type: z.literal(QaTcOperationType.add_row),
    ...sheetRef,
    rowId: Id,
    name: Name.optional(),
    afterRowId: Id.nullable().optional(),
  }),
  z.object({
    type: z.literal(QaTcOperationType.delete_row),
    ...sheetRef,
    rowId: Id,
  }),
  z.object({
    type: z.literal(QaTcOperationType.rename_row),
    ...sheetRef,
    rowId: Id,
    name: Name,
  }),
  z.object({
    type: z.literal(QaTcOperationType.add_column),
    ...sheetRef,
    columnId: Id,
    label: Label.optional(),
    title: Title.optional(),
    afterColumnId: Id.nullable().optional(),
    kind: z.literal(QaTcColumnKind.envResult).optional(),
    columnType: QaTcColumnTypeName.optional(),
  }),
  z.object({
    type: z.literal(QaTcOperationType.convert_column),
    ...sheetRef,
    columnId: Id,
  }),
  z.object({
    type: z.literal(QaTcOperationType.move_row),
    ...sheetRef,
    rowId: Id,
    afterRowId: Id.nullable(),
  }),
  z.object({
    type: z.literal(QaTcOperationType.delete_column),
    ...sheetRef,
    columnId: Id,
  }),
  z.object({
    type: z.literal(QaTcOperationType.set_column_label),
    ...sheetRef,
    columnId: Id,
    label: Label,
  }),
  z.object({
    type: z.literal(QaTcOperationType.set_column_title),
    ...sheetRef,
    columnId: Id,
    title: Title,
  }),
  z.object({
    type: z.literal(QaTcOperationType.set_column_type),
    ...sheetRef,
    columnId: Id,
    columnType: QaTcColumnTypeName,
  }),
  z.object({
    type: z.literal(QaTcOperationType.set_column_options),
    ...sheetRef,
    columnId: Id,
    options: z.array(QaTcOption).max(QA_TC_OPTION_LIMIT),
  }),
  z.object({
    type: z.literal(QaTcOperationType.set_row_links),
    ...sheetRef,
    rowId: Id,
    links: QaTcRowLinks,
  }),
  z.object({
    type: z.literal(QaTcOperationType.add_sheet),
    sheetId: Id,
    name: Name,
    columns: z.array(ColumnInput).max(QA_TC_COLUMN_LIMIT),
    rows: z.array(z.object({ id: Id, name: Name })).max(QA_TC_ROW_LIMIT),
    afterSheetId: Id.nullable().optional(),
  }),
  z.object({
    type: z.literal(QaTcOperationType.delete_sheet),
    sheetId: Id,
  }),
  z.object({
    type: z.literal(QaTcOperationType.rename_sheet),
    sheetId: Id,
    name: Name,
  }),
]);
export type QaTcOperation = z.infer<typeof QaTcOperation>;

export const PatchQaTcWorkbookInput = z.object({
  lockToken: z.string().min(1).max(QA_TC_LOCK_TOKEN_MAX),
  baseVersion: z.int().min(1),
  requestId: z.uuid(),
  operations: z.array(QaTcOperation).min(1).max(QA_TC_OPERATION_LIMIT),
});
export type PatchQaTcWorkbookInput = z.infer<typeof PatchQaTcWorkbookInput>;

export const QaTcAgentOperation = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(QaTcOperationType.set_cell),
    ...sheetRef,
    rowId: Id,
    columnId: Id,
    value: CellText,
    expectedValue: CellText.optional(),
  }),
  z.object({
    type: z.literal(QaTcOperationType.add_sheet),
    sheetId: Id,
    name: Name,
    columns: z.array(ColumnInput).max(QA_TC_COLUMN_LIMIT),
    rows: z.array(z.object({ id: Id, name: Name })).max(QA_TC_ROW_LIMIT),
    afterSheetId: Id.nullable().optional(),
  }),
]);
export type QaTcAgentOperation = z.infer<typeof QaTcAgentOperation>;

export const SaveQaTcAgentDraftInput = z.object({
  baseVersion: z.int().min(1).optional(),
  requestId: z.uuid(),
  operations: z.array(QaTcAgentOperation).min(1).max(QA_TC_OPERATION_LIMIT),
});
export type SaveQaTcAgentDraftInput = z.infer<typeof SaveQaTcAgentDraftInput>;
