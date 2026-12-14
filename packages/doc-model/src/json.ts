import {
  DocumentContent,
  PLANNING_CONTENT,
  type PlanningKind,
} from '@polaris/schema';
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

/**
 * JSON 변환 후 Zod 검증(S-6). 종류를 넘기면 그 종류의 항목 모양(예: 정책 정의표)까지 본다.
 * 실패하면 어긋난 경로만 돌려준다
 */
export function checkDocument(doc: Y.Doc, kind?: PlanningKind): ContentCheck {
  const schema = kind ? PLANNING_CONTENT[kind] : DocumentContent;
  const result = schema.safeParse(toDocumentJson(doc));
  if (result.success) {
    return { ok: true, content: result.data };
  }
  return {
    ok: false,
    paths: result.error.issues.map((issue) => issue.path.join('.')),
  };
}
