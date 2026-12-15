import { z } from 'zod';
import { DocItem, DocumentContent } from './document.ts';

/** IA 항목 종류(저장 노트 "문서 타입별 데이터 위치": 노드 · 이동 화살표) */
export const IaItemType = z.enum(['ia_node', 'ia_link']);
export type IaItemType = z.infer<typeof IaItemType>;

/** 항목 구분 5가지(IA-3). 구분마다 모양이 다르다(IA+3) */
export const IaNodeKind = z.enum([
  'service',
  'main_menu',
  'sub_group',
  'detail',
  'external',
]);
export type IaNodeKind = z.infer<typeof IaNodeKind>;

/** 이동 연결 방향(IA-8): 단방향 → / 양방향 ↔ */
export const IaLinkDirection = z.enum(['one_way', 'two_way']);
export type IaLinkDirection = z.infer<typeof IaLinkDirection>;

/**
 * 노드. 부모 관계는 문서 안에만 둔다(저장 노트 "문서 내부 연결"). parent가 null이면 최상위.
 * 형제 순서는 공통 pos 순이다
 */
export const IaNodeItem = DocItem.extend({
  type: z.literal(IaItemType.enum.ia_node),
  title: z.string(),
  kind: IaNodeKind,
  parent: z.uuid().nullable(),
});

/** 이동 연결(IA-8). 문서 안 연결이라 link로 투영하지 않는다. 끝이 지워지면 화면에서 숨는다 */
export const IaLinkItem = DocItem.extend({
  type: z.literal(IaItemType.enum.ia_link),
  from: z.uuid(),
  to: z.uuid(),
  title: z.string(),
  direction: IaLinkDirection,
});

export const IaItem = z.discriminatedUnion('type', [IaNodeItem, IaLinkItem]);
export type IaItem = z.infer<typeof IaItem>;

/** IA 문서 JSON. 저장 때 이것으로 검증한다(S-6). 크기 한도는 문서 공통(LB-4) */
export const IaDocumentContent = DocumentContent.extend({
  items: z.record(z.uuid(), IaItem),
});
