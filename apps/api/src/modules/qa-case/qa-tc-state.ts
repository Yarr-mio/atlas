import {
  encodeQaTcDoc,
  projectQaTc,
  qaTcDocFromContent,
  qaTcDocFromState,
  upgradeQaTcDoc,
} from '@polaris/doc-model';
import { QaTcContent } from '@polaris/schema';
import * as Y from 'yjs';
import type { Prisma } from '@/infra/prisma/index.ts';

export interface StoredQaTc {
  state: Uint8Array | null;
  content: Prisma.JsonValue;
}

/** 저장된 Y.Doc, 상태가 없으면 기존 JSON 내용에서 변환 */
export function storedQaTcDoc(row: StoredQaTc): Y.Doc {
  const doc =
    row.state && row.state.byteLength > 0
      ? qaTcDocFromState(new Uint8Array(row.state))
      : qaTcDocFromContent(QaTcContent.parse(row.content));
  upgradeQaTcDoc(doc, 'upgrade');
  return doc;
}

export function qaTcStateBytes(doc: Y.Doc): Uint8Array<ArrayBuffer> {
  return new Uint8Array(encodeQaTcDoc(doc));
}

export function qaTcProjection(doc: Y.Doc): Prisma.InputJsonValue {
  return projectQaTc(doc);
}

export function cloneQaTcDoc(doc: Y.Doc): Y.Doc {
  return qaTcDocFromState(qaTcStateBytes(doc));
}
