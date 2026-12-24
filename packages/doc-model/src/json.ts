import {
  DocumentContent,
  FIXED_DOC_CONTENT,
  type FixedDevDocKind,
  isFixedDevDocKind,
  PLANNING_CONTENT,
  PlanningKind,
  type StoredDocumentType,
} from '@polaris/schema';
import * as Y from 'yjs';
import { MARKDOWN_SHARE, selectMarkdown } from './markdown.ts';
import { jsonWithoutNul } from './nul-text.ts';
import { hasPrd, prdBodyJson, prdJson } from './prd.ts';
import { itemsOf, linksOf, metaOf, storedItem } from './structure.ts';

export type ContentCheck =
  { ok: true; content: DocumentContent } | { ok: false; paths: string[] };

/** 항목 칸 JSON. 블록 본문 칸(정책 셀)은 PRD 본문과 같은 블록 JSON으로 */
export function itemsJson(doc: Y.Doc): Record<string, Record<string, unknown>> {
  return Object.fromEntries(
    [...itemsOf(doc).entries()].map(([id, item]) => [
      id,
      Object.fromEntries(
        [...storedItem(item).entries()].map(([key, value]) => [
          key,
          value instanceof Y.XmlFragment ? prdBodyJson(value) : value,
        ]),
      ),
    ]),
  );
}

/** Y.Doc → JSON. 저장 검증 · 투영의 입력이다. 어느 길로 들어왔든 DB가 받지 않는 NUL은 여기서 뺀다 */
export function toDocumentJson(doc: Y.Doc): unknown {
  return jsonWithoutNul({
    meta: metaOf(doc).toJSON(),
    items: itemsJson(doc),
    links: linksOf(doc).toJSON(),
    ...(hasPrd(doc) ? { prd: prdJson(doc) } : {}),
    ...(doc.share.has(MARKDOWN_SHARE) ? { markdown: selectMarkdown(doc) } : {}),
  });
}

function contentSchema(kind: string | undefined) {
  if (kind !== undefined && isFixedDevDocKind(kind)) {
    return FIXED_DOC_CONTENT[kind];
  }
  const planning = PlanningKind.safeParse(kind);
  return planning.success ? PLANNING_CONTENT[planning.data] : DocumentContent;
}

/**
 * JSON 변환 후 Zod 검증(S-6). 종류를 넘기면 그 종류의 항목 모양(예: 정책 정의표 · API 명세)까지 본다.
 * 실패하면 어긋난 경로만 돌려준다
 */
export function checkDocument(
  doc: Y.Doc,
  kind?: StoredDocumentType | FixedDevDocKind,
): ContentCheck {
  const result = contentSchema(kind).safeParse(toDocumentJson(doc));
  if (result.success) {
    return { ok: true, content: result.data };
  }
  return {
    ok: false,
    paths: result.error.issues.map((issue) => issue.path.join('.')),
  };
}
