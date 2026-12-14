import { DocumentContent, PrdDocumentContent } from '@polaris/schema';
import type * as Y from 'yjs';
import { hasPrd, prdJson } from './prd.ts';
import { itemsOf, linksOf, metaOf } from './structure.ts';

export type ContentCheck =
  { ok: true; content: DocumentContent } | { ok: false; paths: string[] };

/** Y.Doc → JSON. 저장 검증 · 투영의 입력이다 */
export function toDocumentJson(doc: Y.Doc): unknown {
  return {
    meta: metaOf(doc).toJSON(),
    items: itemsOf(doc).toJSON(),
    links: linksOf(doc).toJSON(),
    ...(hasPrd(doc) ? { prd: prdJson(doc) } : {}),
  };
}

/** JSON 변환 후 Zod 검증(S-6). PRD는 표 행 모양까지 본다. 실패하면 어긋난 경로만 돌려준다 */
export function checkDocument(doc: Y.Doc): ContentCheck {
  const schema = hasPrd(doc) ? PrdDocumentContent : DocumentContent;
  const result = schema.safeParse(toDocumentJson(doc));
  if (result.success) {
    return { ok: true, content: result.data };
  }
  return {
    ok: false,
    paths: result.error.issues.map((issue) => issue.path.join('.')),
  };
}
