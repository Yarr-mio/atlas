import { z } from 'zod';
import { DocumentContent } from './document.ts';
import { CanvasPlaceCells } from './erd.ts';
import {
  fixedDocItem,
  ItemRef,
  LinkableName,
  LongText,
  RepoAliasCell,
  ShortText,
} from './fixed-doc-fields.ts';

/** 아키텍처 개요 항목 종류(공통 개발 문서 설계 3절). anchor는 노드. 설명은 문서의 Markdown 본문(Y.Text) */
export const ArchitectureItemType = z.enum(['node', 'arrow']);
export type ArchitectureItemType = z.infer<typeof ArchitectureItemType>;

export const ArchitectureNodeKind = z.enum([
  'service',
  'database',
  'external',
  'queue',
]);
export type ArchitectureNodeKind = z.infer<typeof ArchitectureNodeKind>;

export const ArchitectureNodeCells = z.object({
  kind: ArchitectureNodeKind.default('service'),
  name: LinkableName,
  repoAlias: RepoAliasCell.nullable().default(null),
  description: LongText.default(''),
});
export type ArchitectureNodeCells = z.infer<typeof ArchitectureNodeCells>;

/** 화살표: 노드 → 노드. label은 HTTP · WebSocket · 큐 등 */
export const ArchitectureArrowCells = z.object({
  from: ItemRef,
  to: ItemRef,
  label: ShortText.default(''),
});
export type ArchitectureArrowCells = z.infer<typeof ArchitectureArrowCells>;

export const ArchitectureItem = z.discriminatedUnion('type', [
  fixedDocItem(
    ArchitectureItemType.enum.node,
    ArchitectureNodeCells.extend(CanvasPlaceCells),
  ),
  fixedDocItem(ArchitectureItemType.enum.arrow, ArchitectureArrowCells),
]);

/** 아키텍처 개요 JSON. 저장 때 이것으로 검증한다(S-6) */
export const ArchitectureContent = DocumentContent.extend({
  items: z.record(z.uuid(), ArchitectureItem),
});
