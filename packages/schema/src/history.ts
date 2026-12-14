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

/** document_change.summary: 직전 저장 JSON과 이번 JSON의 항목(anchor) 단위 비교 */
export const DocumentChangeSummary = z.object({
  items: z.array(ItemChange),
});
export type DocumentChangeSummary = z.infer<typeof DocumentChangeSummary>;
