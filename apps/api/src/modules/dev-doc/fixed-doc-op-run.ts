import { HttpStatus } from '@nestjs/common';
import {
  canonicalJson,
  deleteFixedItem,
  type FixedDocEdit,
} from '@polaris/doc-model';
import { type DocumentInverseOp, ErrorCode } from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';

const EditReason = { Duplicate: 'duplicate', Invalid: 'invalid' } as const;

/** 고정 문서 연산을 적용하는 동안 모으는 것. 역연산은 연산을 적용한 순서다 */
export interface FixedOpRun {
  readonly doc: Y.Doc;
  readonly inverseOps: DocumentInverseOp[];
}

export interface FixedOpsResult {
  /** 연산마다 만들거나 고친 항목의 id. 문서에 딸린 글을 고친 연산은 null */
  readonly items: readonly { op: string; id: string | null }[];
  readonly inverseOps: readonly DocumentInverseOp[];
}

export function rejectEdit(
  message: string,
  status: HttpStatus = HttpStatus.BAD_REQUEST,
): AppError {
  return new AppError(ErrorCode.DocumentValidationFailed, status, message);
}

/** 명령이 거부한 이유를 AI가 고칠 수 있는 말로 바꾼다 */
function assertEdit(edit: FixedDocEdit): string {
  if (edit.ok) {
    return edit.id;
  }
  if (edit.reason === EditReason.Duplicate) {
    throw rejectEdit(
      `이미 있는 이름입니다(${edit.existing}). 있는 항목을 고치거나 다른 이름을 쓰세요.`,
      HttpStatus.CONFLICT,
    );
  }
  if (edit.reason === EditReason.Invalid) {
    throw rejectEdit(`칸의 값이 올바르지 않습니다(${edit.fields.join(', ')}).`);
  }
  throw rejectEdit('고칠 항목을 찾을 수 없습니다.');
}

/** 새 항목을 만들고, 되돌릴 때 지우게 적는다 */
export function createItem(run: FixedOpRun, edit: FixedDocEdit): string {
  const itemId = assertEdit(edit);
  run.inverseOps.push({
    kind: 'ydoc_item_delete',
    itemId,
    afterFields: snapshotYdocItemFields(run.doc, itemId),
  });
  return itemId;
}

/**
 * 있던 항목을 바꾸고, 되돌릴 때 이전 칸으로 돌리게 적는다.
 * 직후 값을 연산마다 남겨야 같은 항목을 여러 번 고친 요청도 역순으로 하나씩 맞춰 되돌린다
 */
export function changeItem(
  run: FixedOpRun,
  itemId: string,
  change: () => FixedDocEdit,
): string {
  const previousFields = snapshotYdocItemFields(run.doc, itemId);
  assertEdit(change());
  const afterFields = snapshotYdocItemFields(run.doc, itemId);
  if (canonicalJson(previousFields) !== canonicalJson(afterFields)) {
    run.inverseOps.push({
      kind: 'ydoc_item_restore',
      itemId,
      previousFields,
      afterFields,
    });
  }
  return itemId;
}

export function removeItem(run: FixedOpRun, itemId: string): string {
  return changeItem(run, itemId, () =>
    deleteFixedItem(run.doc, itemId)
      ? { ok: true, id: itemId }
      : { ok: false, reason: 'missing' },
  );
}

/** 이름이나 id로 살아 있는 항목 하나를 고른다. 이름이 겹치면 id를 알려 주고 다시 고르게 한다 */
export function pickItem<T extends { id: string; name: string }>(
  items: readonly T[],
  label: string,
  ref: string,
): T {
  const byId = items.find(({ id }) => id === ref);
  if (byId) {
    return byId;
  }
  const named = items.filter(({ name }) => name === ref);
  if (named.length > 1) {
    const ids = named.map(({ id }) => id).join(', ');
    throw rejectEdit(
      `이름이 '${ref}'인 ${label} 항목이 여러 개입니다. id로 고르세요(${ids}).`,
    );
  }
  if (!named[0]) {
    throw rejectEdit(`${label} '${ref}' 항목을 찾을 수 없습니다.`);
  }
  return named[0];
}

/** 비우면 null로 저장하는 칸. 웹의 입력 칸과 같다 */
const EMPTY_AS_NULL: ReadonlySet<string> = new Set([
  'defaultValue',
  'repoAlias',
]);

const storedCell = (key: string, value: unknown): unknown =>
  EMPTY_AS_NULL.has(key) && typeof value === 'string' && value.trim() === ''
    ? null
    : value;

/** 보내지 않은 칸을 뺀다. undefined를 그대로 넘기면 저장 스키마의 기본값으로 덮인다 */
export function sentCells<T extends object>(cells: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(cells)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, storedCell(key, value)]),
  ) as Partial<T>;
}

/** 연산 하나를 실행한다. 거절되면 몇 번째 연산인지 메시지 앞에 붙인다 */
export function atOp<T>(op: { op: string }, index: number, run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }
    throw new AppError(
      error.code,
      error.status,
      `ops[${index}] ${op.op}: ${error.message}`,
      error.extensions,
    );
  }
}

/** 연산을 순서대로 적용한다. 앞선 연산이 만든 항목을 뒤 연산이 이름으로 쓸 수 있다 */
export function runFixedOps<Op extends { op: string }>(
  doc: Y.Doc,
  ops: readonly Op[],
  apply: (run: FixedOpRun, op: Op, index: number) => string | null,
): FixedOpsResult {
  const run: FixedOpRun = { doc, inverseOps: [] };
  const items = ops.map((op, index) =>
    atOp(op, index, () => ({ op: op.op, id: apply(run, op, index) })),
  );
  return { items, inverseOps: run.inverseOps };
}

/**
 * 사본에 끝까지 적용해 본다. 열린 문서에 쓰다가 거절되면 되돌려도 그 사이의 글이 접속자 화면과 문서 기록에 남는다.
 * 비밀 값으로 거절한 글이 새지 않으려면 먼저 사본에서 걸러야 한다
 */
export function tryOnCopy(doc: Y.Doc, apply: (copy: Y.Doc) => unknown): void {
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(doc));
    apply(copy);
  } finally {
    copy.destroy();
  }
}
