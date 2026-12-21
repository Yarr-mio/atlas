import { z } from 'zod';

/** 저장 사이 항목 하나의 변화(L2). 순서만 바뀌면 moved, 소프트 삭제를 되돌리면 restored */
export const ItemChangeKind = z.enum([
  'added',
  'updated',
  'moved',
  'deleted',
  'restored',
]);
export type ItemChangeKind = z.infer<typeof ItemChangeKind>;

export const ItemChange = z.object({
  itemKey: z.uuid(),
  kind: ItemChangeKind,
  /** 그때의 항목 제목 · 코드 사본(항목이 바뀌어도 이력은 그대로 읽힌다) */
  label: z.string(),
  code: z.string().nullable(),
  /** updated일 때 바뀐 칸 */
  fields: z.array(z.string()),
});
export type ItemChange = z.infer<typeof ItemChange>;

/** Markdown 개발 문서의 절(H2) 하나의 변화(D-12). 이전 값은 남기지 않는다(2026-12-08) */
export const SectionChangeKind = z.enum(['added', 'updated', 'deleted']);
export type SectionChangeKind = z.infer<typeof SectionChangeKind>;

/** 첫 H2 앞부분(머리말)의 절 제목 */
export const PREAMBLE_SECTION_TITLE = '';

export const SectionChange = z.object({
  /** H2 제목. 첫 H2 앞부분은 PREAMBLE_SECTION_TITLE */
  title: z.string(),
  kind: SectionChangeKind,
});
export type SectionChange = z.infer<typeof SectionChange>;

/**
 * document_change.summary: 직전 저장과 이번 저장의 비교.
 * 구조화 문서는 항목(anchor) 단위 items, Markdown 개발 문서는 절(H2) 단위 sections
 */
export const DocumentChangeSummary = z.object({
  items: z.array(ItemChange).default([]),
  sections: z.array(SectionChange).default([]),
});
export type DocumentChangeSummary = z.infer<typeof DocumentChangeSummary>;
