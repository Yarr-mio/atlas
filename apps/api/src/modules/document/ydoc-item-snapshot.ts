import { DocShare, prdBodyJson } from '@polaris/doc-model';
import type { DocumentInverseOp } from '@polaris/schema';
import * as Y from 'yjs';

/** Y.XmlFragment 셀을 손실 없이 직렬화하기 위한 마커 키(W14-05 #1) */
export const XML_BLOCKS_KEY = '__xmlBlocks';

const InverseKind = {
  YdocItemDelete: 'ydoc_item_delete',
  YdocItemRestore: 'ydoc_item_restore',
} as const;

export function isXmlBlocksWrapper(
  value: unknown,
): value is { [XML_BLOCKS_KEY]: unknown[] } {
  return (
    typeof value === 'object' &&
    value !== null &&
    XML_BLOCKS_KEY in value &&
    Array.isArray((value as Record<string, unknown>)[XML_BLOCKS_KEY])
  );
}

/** Y.Map 항목을 직렬화한다. Y.XmlFragment는 XML 문자열 대신 블록 JSON으로 보존한다 */
export function snapshotYdocItemFields(
  doc: Y.Doc,
  itemId: string,
): Record<string, unknown> {
  const item = doc.getMap<Y.Map<unknown>>(DocShare.Items).get(itemId);
  if (!item) {
    return {};
  }
  const fields: Record<string, unknown> = {};
  for (const [key, value] of item.entries()) {
    fields[key] =
      value instanceof Y.XmlFragment
        ? { [XML_BLOCKS_KEY]: prdBodyJson(value) }
        : value;
  }
  return fields;
}

/** 같은 항목을 한 요청에서 여러 번 바꿀 때 첫 역연산만 남겨 afterFields 비교 충돌을 막는다(#26) */
export function compactYdocInverseOps(
  ops: readonly DocumentInverseOp[],
): DocumentInverseOp[] {
  const seen = new Set<string>();
  const compacted: DocumentInverseOp[] = [];
  for (const op of ops) {
    if (
      op.kind === InverseKind.YdocItemDelete ||
      op.kind === InverseKind.YdocItemRestore
    ) {
      if (seen.has(op.itemId)) {
        continue;
      }
      seen.add(op.itemId);
    }
    compacted.push(op);
  }
  return compacted;
}

/** 변경 직후의 Y.Doc에서 ydoc_item_delete/restore 역연산의 afterFields를 채운다 */
export function attachAfterFieldSnapshots(
  doc: Y.Doc,
  ops: readonly DocumentInverseOp[],
): DocumentInverseOp[] {
  return ops.map((op) => {
    if (
      op.kind === InverseKind.YdocItemDelete ||
      op.kind === InverseKind.YdocItemRestore
    ) {
      return { ...op, afterFields: snapshotYdocItemFields(doc, op.itemId) };
    }
    return op;
  });
}
