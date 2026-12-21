import { z } from 'zod';
import { AnchorKind } from './link.ts';
import { PlanningKind, ProjectKey } from './project.ts';

export const SEARCH_QUERY_MAX = 100;

/** 기획 문서 다섯 종류의 보이는 이름(명세 C-1). 사이드바 · 검색이 같이 쓴다 */
export const PLANNING_KIND_LABEL: Readonly<Record<PlanningKind, string>> = {
  prd: 'PRD',
  ia: 'IA',
  policy: '정책 정의표',
  flow: '사용자 흐름',
  screens: '화면 설계',
};

/** ⌘K 검색 입력(IA-6). project는 지금 보고 있는 프로젝트 키: 그 결과를 먼저 묶는다(F01 · F02 결정 1) */
export const SearchQuery = z.object({
  q: z.string().trim().min(1).max(SEARCH_QUERY_MAX),
  project: ProjectKey.optional(),
});
export type SearchQuery = z.infer<typeof SearchQuery>;

export const SearchProject = z.object({
  key: ProjectKey,
  name: z.string(),
});
export type SearchProject = z.infer<typeof SearchProject>;

export const SearchHitType = z.enum(['document', 'item', 'dev_doc']);
export type SearchHitType = z.infer<typeof SearchHitType>;

const SearchHitBase = z.object({
  project: SearchProject,
  documentId: z.uuid(),
  documentKind: PlanningKind,
});

/** 기획 문서 하나, 그 안 항목 하나(서버에 투영된 anchor, F01 · F02 결정 2), 또는 개발 문서 하나(W11-06) */
export const SearchHit = z.discriminatedUnion('type', [
  SearchHitBase.extend({ type: z.literal(SearchHitType.enum.document) }),
  SearchHitBase.extend({
    type: z.literal(SearchHitType.enum.item),
    itemKey: z.uuid(),
    anchorKind: AnchorKind,
    label: z.string(),
    code: z.string().nullable(),
  }),
  z.object({
    type: z.literal(SearchHitType.enum.dev_doc),
    project: SearchProject,
    devDocId: z.uuid(),
    title: z.string(),
    fileName: z.string(),
  }),
]);
export type SearchHit = z.infer<typeof SearchHit>;

/** current = 지금 프로젝트, others = 같은 팀 다른 프로젝트("다른 프로젝트" 묶음) */
export const SearchResult = z.object({
  current: z.array(SearchHit),
  others: z.array(SearchHit),
});
export type SearchResult = z.infer<typeof SearchResult>;
