import { HttpStatus } from '@nestjs/common';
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
