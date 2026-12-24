import { z } from 'zod';

/**
 * 투영한 anchor 종류(저장 S-3). 항목은 기획 문서 종류마다 하나, section은 PRD 절(W04-03).
 * 화면 설계는 화면(최상위 프레임) · 화면 요소 · 설명 핀으로 나눈다(W08-01 TR-1).
 * dev_doc은 개발 문서 자체(문서마다 하나)이고 Y.Doc이 아니라 RDB에서 만든다(알림 노트 6절)
 */
export const AnchorKind = z.enum([
  'requirement',
  'ia_node',
  'policy_row',
  'flow_step',
  'screen',
  'section',
  'screen_element',
  'description_pin',
  'dev_doc',
]);
export type AnchorKind = z.infer<typeof AnchorKind>;

/**
 * 공통 고정 문서 항목의 anchor 종류(CM-4). DB의 anchor_kind에는 AnchorKind 뒤에 이어진다.
 * 기획 화면의 연결 · 검색에 아직 나오지 않으므로(W12-02) AnchorKind와 나눠 둔다
 */
export const FixedDocItemKind = z.enum([
  'endpoint',
  'api_schema',
  'error_code',
  'erd_table',
  'erd_column',
  'arch_node',
  'environment',
  'env_var',
]);
export type FixedDocItemKind = z.infer<typeof FixedDocItemKind>;

/** 저장된 anchor의 종류 전체 */
export type StoredAnchorKind = AnchorKind | FixedDocItemKind;

/** 문서 간 링크 종류(ERD link.kind) */
export const LinkKind = z.enum(['trace', 'wikilink']);
export type LinkKind = z.infer<typeof LinkKind>;

/** 링크 원본이 있는 곳(ADR-003). 문서 출발은 Y.Doc 투영본, 이슈 출발은 RDB 원본 */
export const LinkOrigin = z.enum(['document', 'issue']);
export type LinkOrigin = z.infer<typeof LinkOrigin>;

/** 링크 판정(S-3): 대상이 없거나 지워지면 끊김, 확인값과 대상 해시가 다르면 재검토 필요 */
export const LinkStatus = z.enum(['ok', 'needs_review', 'broken']);
export type LinkStatus = z.infer<typeof LinkStatus>;
