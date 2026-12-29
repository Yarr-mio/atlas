import { HttpStatus } from '@nestjs/common';
import { visibleDependents } from '@polaris/doc-model';
import {
  type DocumentInverseOp,
  type DocumentProposalChangeSummary,
  ErrorCode,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { snapshotYdocItemFields } from '@/modules/document/ydoc-item-snapshot.ts';

export interface PlanningOpApplyResult {
  createdIds: string[];
  inverseOps: DocumentInverseOp[];
}

export function createApplyResult(): PlanningOpApplyResult {
  return { createdIds: [], inverseOps: [] };
}

export function assertFound<T>(
  value: T | null | undefined | false,
  message: string,
): asserts value is Exclude<T, null | undefined | false> {
  if (!value) {
    throw new AppError(
      ErrorCode.DocumentValidationFailed,
      HttpStatus.BAD_REQUEST,
      message,
    );
  }
}

export function recordItemRestore(
  doc: Y.Doc,
  itemId: string,
  ops: DocumentInverseOp[],
): void {
  const fields = snapshotYdocItemFields(doc, itemId);
  if (Object.keys(fields).length > 0) {
    ops.push({
      kind: 'ydoc_item_restore',
      itemId,
      previousFields: fields,
    });
  }
}

/** 추가한 항목과, 명령이 함께 만든 항목(흐름의 `시작` 단계 · 기능 명세를 쓰는 화면 연결)을 되돌릴 때 지우게 적는다 */
export function recordCreatedWithParts(
  doc: Y.Doc,
  itemId: string,
  out: PlanningOpApplyResult,
): void {
  out.createdIds.push(itemId);
  out.inverseOps.push({ kind: 'ydoc_item_delete', itemId });
  for (const id of visibleDependents(doc, new Set([itemId]))) {
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id, part: true });
  }
}

export function snapshotTextFields(
  doc: Y.Doc,
  itemId: string,
): Record<string, unknown> | null {
  const fields = snapshotYdocItemFields(doc, itemId);
  return Object.keys(fields).length > 0 ? fields : null;
}

export function makeSummary(
  opKind: DocumentProposalChangeSummary['opKind'],
  label: string,
): DocumentProposalChangeSummary {
  return { opKind, label };
}

export function paragraphElements(text: string): Y.XmlElement[] {
  const lines = text.split('\n');
  return lines.map((line) => {
    const p = new Y.XmlElement('paragraph');
    if (line.length > 0) {
      p.insert(0, [new Y.XmlText(line)]);
    }
    return p;
  });
}

export function hasTargetId(ids: Set<string>, value: string | undefined): void {
  if (value !== undefined) {
    ids.add(value);
  }
}
