import { z } from 'zod';
import { QaCaseParam } from './qa.ts';
import { PageQuery, pageOf } from './pagination.ts';

/** QA TC 통합 문서 상한 */
export const QA_TC_SHEET_LIMIT = 10;
export const QA_TC_COLUMN_LIMIT = 30;
export const QA_TC_ROW_LIMIT = 500;
export const QA_TC_CELL_MAX = 2000;
export const QA_TC_NOTE_MAX = 2000;
export const QA_TC_NAME_MAX = 100;
export const QA_TC_TITLE_MAX = 200;
export const QA_TC_LABEL_MAX = 50;
export const QA_TC_OPERATION_LIMIT = 500;
/** 저장된 통합 문서 JSON의 UTF-8 바이트 상한 */
export const QA_TC_CONTENT_MAX_BYTES = 1_500_000;
/** 변경 요청 본문 나누기 기준, 서버 본문 한도 100kb 이하 */
export const QA_TC_REQUEST_MAX_BYTES = 90_000;

export const QA_TC_LOCK_HEARTBEAT_MS = 10_000;
export const QA_TC_LOCK_TTL_MS = 90_000;

const QA_TC_LOCK_TOKEN_MAX = 200;
const ALPHABET_SIZE = 26;
const UPPERCASE_A = 65;

export const QA_TC_DEFAULT_SHEET_NAME = '시트1';
export const QA_TC_DEFAULT_COLUMN_TITLES = [
  '테스트 항목',
  '절차',
  '기대 결과',
] as const;
export const QA_TC_DEFAULT_ROW_COUNT = 5;

export const QaTcResult = z.enum(['pass', 'fail', 'in_progress']);
export type QaTcResult = z.infer<typeof QaTcResult>;

const Id = z.uuid();
const Name = z.string().max(QA_TC_NAME_MAX);
const Title = z.string().max(QA_TC_TITLE_MAX);
const Label = z.string().max(QA_TC_LABEL_MAX);
const CellText = z.string().max(QA_TC_CELL_MAX);
const NoteText = z.string().max(QA_TC_NOTE_MAX);

export const QaTcColumn = z.object({
  id: Id,
  label: Label,
  title: Title,
});
export type QaTcColumn = z.infer<typeof QaTcColumn>;

export const QaTcRow = z.object({
  id: Id,
  name: Name,
  result: QaTcResult.nullable(),
  note: NoteText,
  cells: z.record(Id, CellText),
});
export type QaTcRow = z.infer<typeof QaTcRow>;

export const QaTcSheet = z.object({
  id: Id,
  name: Name,
  columns: z.array(QaTcColumn).max(QA_TC_COLUMN_LIMIT),
  rows: z.array(QaTcRow).max(QA_TC_ROW_LIMIT),
});
export type QaTcSheet = z.infer<typeof QaTcSheet>;

export const QaTcContent = z.object({
  sheets: z.array(QaTcSheet).min(1).max(QA_TC_SHEET_LIMIT),
});
export type QaTcContent = z.infer<typeof QaTcContent>;

export const QaTcWorkbookParam = QaCaseParam;
export type QaTcWorkbookParam = z.infer<typeof QaTcWorkbookParam>;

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
  set_column_label: 'set_column_label',
  set_column_title: 'set_column_title',
  add_sheet: 'add_sheet',
  delete_sheet: 'delete_sheet',
  rename_sheet: 'rename_sheet',
} as const;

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
    type: z.literal(QaTcOperationType.add_sheet),
    sheetId: Id,
    name: Name,
    columns: z
      .array(z.object({ id: Id, label: Label, title: Title }))
      .max(QA_TC_COLUMN_LIMIT),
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

export const QaTcActorKind = {
  user: 'user',
  agent: 'agent',
} as const;
export type QaTcActorKind = (typeof QaTcActorKind)[keyof typeof QaTcActorKind];

export const QaTcAgentOperation = z.discriminatedUnion('type', [
  z.object({
    type: z.literal(QaTcOperationType.set_cell),
    ...sheetRef,
    rowId: Id,
    columnId: Id,
    value: CellText,
    /** 에이전트가 읽은 시점의 셀 값, 적용 시점 값과 다르면 충돌 */
    expectedValue: CellText.optional(),
  }),
  z.object({
    type: z.literal(QaTcOperationType.add_sheet),
    sheetId: Id,
    name: Name,
    columns: z
      .array(z.object({ id: Id, label: Label, title: Title }))
      .max(QA_TC_COLUMN_LIMIT),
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

export const QaTcVersion = z.object({
  version: z.int().min(1),
});
export type QaTcVersion = z.infer<typeof QaTcVersion>;

export const AcquireQaTcLockInput = z.object({
  takeover: z.boolean().optional(),
});
export type AcquireQaTcLockInput = z.infer<typeof AcquireQaTcLockInput>;

export const QaTcLockTokenInput = z.object({
  lockToken: z.string().min(1).max(QA_TC_LOCK_TOKEN_MAX),
});
export type QaTcLockTokenInput = z.infer<typeof QaTcLockTokenInput>;

export const QaTcLockHolder = z.object({
  userId: z.uuid(),
  name: z.string(),
  expiresAt: z.iso.datetime(),
});
export type QaTcLockHolder = z.infer<typeof QaTcLockHolder>;

export const QaTcLockGrant = z.object({
  lockToken: z.string(),
  expiresAt: z.iso.datetime(),
  heartbeatIntervalMs: z.int(),
});
export type QaTcLockGrant = z.infer<typeof QaTcLockGrant>;

export const QA_TC_COLLAB_PREFIX = 'qa-tc:';

/** TC 협업 연결 문서 이름 */
export function qaTcCollabName(qaCaseId: string): string {
  return `${QA_TC_COLLAB_PREFIX}${qaCaseId}`;
}

export const QaTcPerson = z.object({
  userId: z.uuid(),
  name: z.string(),
});

export const QaTcWorkbook = z.object({
  qaCaseId: z.uuid(),
  version: z.int().min(1),
  content: QaTcContent,
  /** 협업 연결에 쓰는 문서 이름, 경로는 기존 /collab */
  collabName: z.string(),
  createdBy: QaTcPerson.nullable(),
  createdAt: z.iso.datetime(),
  updatedBy: QaTcPerson,
  updatedAt: z.iso.datetime(),
  updatedActorKind: z.enum([QaTcActorKind.user, QaTcActorKind.agent]),
  updatedViaGrantId: z.uuid().nullable(),
});
export type QaTcWorkbook = z.infer<typeof QaTcWorkbook>;

/** TC 접속자의 선택 위치, awareness의 qaTcSelection 칸 */
export const QaTcSelection = z.object({
  sheetId: z.uuid().nullable(),
  rowId: z.uuid().nullable(),
  columnId: z.uuid().nullable(),
});
export type QaTcSelection = z.infer<typeof QaTcSelection>;
export const QA_TC_SELECTION_FIELD = 'qaTcSelection';

export const QaTcHistoryQuery = PageQuery.extend({
  sheetId: z.uuid().optional(),
  actorKind: z.enum([QaTcActorKind.user, QaTcActorKind.agent]).optional(),
  userId: z.uuid().optional(),
});
export type QaTcHistoryQuery = z.infer<typeof QaTcHistoryQuery>;

export const QaTcHistoryItem = z.object({
  sheetId: z.uuid().nullable(),
  rowId: z.uuid().nullable(),
  columnId: z.uuid().nullable(),
  target: z.enum(['sheet', 'column', 'row', 'cell']),
  field: z.string().nullable(),
  changeType: z.enum(['add', 'edit', 'delete', 'restore']),
  beforeValue: z.union([z.string(), z.number(), z.boolean()]).nullable(),
  afterValue: z.union([z.string(), z.number(), z.boolean()]).nullable(),
});

export const QaTcHistoryGroup = z.object({
  id: z.uuid(),
  actor: QaTcPerson.nullable(),
  actorKind: z.enum([QaTcActorKind.user, QaTcActorKind.agent]),
  viaGrantId: z.uuid().nullable(),
  requestId: z.uuid().nullable(),
  changedAt: z.iso.datetime(),
  items: z.array(QaTcHistoryItem),
});

export const QaTcHistoryPage = pageOf(QaTcHistoryGroup);
export type QaTcHistoryPage = z.infer<typeof QaTcHistoryPage>;

/** 열 머리 표시 이름, label이 비면 열 순서의 A, B, C */
export function qaTcColumnLabel(index: number, label: string): string {
  if (label.trim() !== '') {
    return label;
  }
  let n = index;
  let letters = '';
  do {
    letters = String.fromCharCode(UPPERCASE_A + (n % ALPHABET_SIZE)) + letters;
    n = Math.floor(n / ALPHABET_SIZE) - 1;
  } while (n >= 0);
  return letters;
}
