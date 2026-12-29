import { z } from 'zod';
import { DevDocParam, DevDocPerson, DocumentVariant } from './dev-doc.ts';
import { ItemChange, SectionChange } from './history.ts';
import { PrdInfoField } from './prd.ts';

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
  revertible: z.boolean().default(false),
  revertedAt: z.iso.datetime().nullable().default(null),
});
export type DevDocHistoryEntry = z.infer<typeof DevDocHistoryEntry>;

/** 이력 되돌리기 경로 파라미터(D02) */
export const DevDocHistoryChangeParam = DevDocParam.extend({
  changeId: z.uuid(),
});
export type DevDocHistoryChangeParam = z.infer<typeof DevDocHistoryChangeParam>;

/** 되돌리기 결과(MCP revert_change · 웹 D02 공용) */
export const RevertDocumentChangeResult = z.object({
  changeId: z.uuid(),
  documentId: z.uuid(),
  revertedAt: z.iso.datetime(),
  newChangeId: z.uuid().nullable(),
  rev: z.string(),
});
export type RevertDocumentChangeResult = z.infer<
  typeof RevertDocumentChangeResult
>;

/** 역연산 종류(W14-04/W14-05: Markdown · Y.Doc 항목/링크 · PRD 정보/절 · 정책 셀) */
export const DocumentInverseOp = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('markdown_replace'),
    before: z.string(),
    after: z.string(),
    sectionTitle: z.string().optional(),
    sectionIndex: z.number().int().min(0).optional(),
    contextBefore: z.string().optional(),
    contextAfter: z.string().optional(),
  }),
  z.object({
    kind: z.literal('ydoc_item_delete'),
    itemId: z.uuid(),
    /** 추가한 항목에 딸려 함께 만든 항목. 그 뒤 따로 지웠으면 되돌릴 때 건너뛴다 */
    part: z.literal(true).optional(),
    afterFields: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    kind: z.literal('ydoc_item_restore'),
    itemId: z.uuid(),
    previousFields: z.record(z.string(), z.unknown()),
    afterFields: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    kind: z.literal('ydoc_link_delete'),
    linkId: z.uuid(),
  }),
  z.object({
    kind: z.literal('ydoc_link_restore'),
    linkId: z.uuid(),
    previousFields: z.record(z.string(), z.unknown()),
  }),
  z.object({
    kind: z.literal('prd_info_restore'),
    field: PrdInfoField,
    previousValue: z.string(),
    afterValue: z.string().optional(),
  }),
  z.object({
    kind: z.literal('prd_section_restore'),
    sectionId: z.uuid(),
    previousBlocks: z.array(z.unknown()),
    afterBlocks: z.array(z.unknown()).optional(),
  }),
  z.object({
    kind: z.literal('policy_cell_restore'),
    rowId: z.uuid(),
    columnId: z.uuid(),
    previousText: z.string(),
    afterText: z.string().optional(),
  }),
]);
export type DocumentInverseOp = z.infer<typeof DocumentInverseOp>;

export const DocumentInversePayload = z.object({
  version: z.literal(1),
  ops: z.array(DocumentInverseOp).min(1),
});
export type DocumentInversePayload = z.infer<typeof DocumentInversePayload>;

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
