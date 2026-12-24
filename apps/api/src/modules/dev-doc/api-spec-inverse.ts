import {
  DocShare,
  setApiEndpointError,
  setApiEndpointTag,
} from '@polaris/doc-model';
import type { DocumentInverseOp } from '@polaris/schema';
import type * as Y from 'yjs';

const InverseKind = {
  YdocItemDelete: 'ydoc_item_delete',
  YdocItemRestore: 'ydoc_item_restore',
} as const;

export function snapshotYdocItem(
  doc: Y.Doc,
  id: string,
): Record<string, unknown> {
  const item = doc.getMap<Y.Map<unknown>>(DocShare.Items).get(id);
  return item ? { ...item.toJSON() } : {};
}

/** 변경이 끝난 Y.Doc에서 각 역연산 대상의 직후 스냅샷(afterFields)을 채운다 */
export function attachAfterFields(
  doc: Y.Doc,
  ops: readonly DocumentInverseOp[],
): DocumentInverseOp[] {
  return ops.map((op) => {
    if (
      op.kind === InverseKind.YdocItemDelete ||
      op.kind === InverseKind.YdocItemRestore
    ) {
      return { ...op, afterFields: snapshotYdocItem(doc, op.itemId) };
    }
    return op;
  });
}

export function syncEndpointSetCells(
  doc: Y.Doc,
  endpointId: string,
  current: { tags: readonly string[]; errors: readonly string[] },
  input: { tags?: string[]; errors?: string[] },
): void {
  if (input.tags) {
    const next = new Set(input.tags.map((t) => t.trim()).filter(Boolean));
    for (const tag of current.tags) {
      if (!next.has(tag)) {
        setApiEndpointTag(doc, endpointId, { tag, on: false });
      }
    }
    for (const tag of next) {
      setApiEndpointTag(doc, endpointId, { tag, on: true });
    }
  }
  if (input.errors) {
    const next = new Set(input.errors);
    for (const code of current.errors) {
      if (!next.has(code)) {
        setApiEndpointError(doc, endpointId, { errorCode: code, on: false });
      }
    }
    for (const errorCode of next) {
      setApiEndpointError(doc, endpointId, { errorCode, on: true });
    }
  }
}
