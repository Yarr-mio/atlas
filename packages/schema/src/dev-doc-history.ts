import { z } from 'zod';
import { DevDocPerson, DocumentVariant } from './dev-doc.ts';
import { ItemChange, SectionChange } from './history.ts';

/** Markdown 본문 버전(D-9): 사람용 · AI용. 구조화(고정 문서)는 Markdown이 아니다 */
export const MarkdownVariant = DocumentVariant.exclude(['structured']);
export type MarkdownVariant = z.infer<typeof MarkdownVariant>;

/** 저장 묶음의 작성자. via는 에이전트 경유일 때 클라이언트 이름(W14 전에는 늘 null) */
export const DevDocHistoryActor = DevDocPerson.extend({
  via: z.string().nullable(),
});
export type DevDocHistoryActor = z.infer<typeof DevDocHistoryActor>;

/** 이력 탭의 저장 묶음 하나(D-12 · D02): 누가 · 언제 · 어느 본문의 어느 절. 고정 문서는 바뀐 항목(CM-6) */
export const DevDocHistoryEntry = z.object({
  id: z.uuid(),
  at: z.iso.datetime(),
  variant: DocumentVariant,
  actors: z.array(DevDocHistoryActor),
  items: z.array(ItemChange),
  sections: z.array(SectionChange),
});
export type DevDocHistoryEntry = z.infer<typeof DevDocHistoryEntry>;

/** 이력 탭이 한 번에 받는 최근 저장 묶음 수 */
export const DEV_DOC_HISTORY_LIMIT = 100;

/** 그 문서의 모든 본문의 저장 묶음, 최근 것부터 */
export const DevDocHistory = z.object({
  items: z.array(DevDocHistoryEntry),
});
export type DevDocHistory = z.infer<typeof DevDocHistory>;

/** Markdown 내보내기(D-11): 고른 본문 하나 + 속성 frontmatter(D-3) */
export const DevDocExportQuery = z.object({
  variant: MarkdownVariant.default(MarkdownVariant.enum.human),
});
export type DevDocExportQuery = z.infer<typeof DevDocExportQuery>;

/** 내보낸 파일 하나. 웹이 이 이름으로 내려받는다 */
export const DevDocExport = z.object({
  fileName: z.string(),
  markdown: z.string(),
});
export type DevDocExport = z.infer<typeof DevDocExport>;
