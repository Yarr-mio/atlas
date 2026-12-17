import {
  AnchorKind,
  PLANNING_KIND_LABEL,
  PlanningKind,
  type SearchHit,
  SearchHitType,
  type SearchResult,
} from '@polaris/schema';
import type { AnchorSearchRow } from '@/infra/prisma/index.ts';

/** 지금 프로젝트 · 다른 프로젝트 묶음마다 최대 결과 수 */
export const SEARCH_GROUP_LIMIT = 20;

export interface DocumentSearchRow {
  id: string;
  type: PlanningKind;
  project: { key: string; name: string };
}

/** 검색어가 이름(PRD · 정책 정의표 …)에 들어 있는 기획 문서 종류. 기획 문서는 제목 칸이 없어 종류 이름으로 찾는다 */
export function matchingPlanningKinds(query: string): PlanningKind[] {
  const needle = query.toLocaleLowerCase();
  return PlanningKind.options.filter((kind) =>
    PLANNING_KIND_LABEL[kind].toLocaleLowerCase().includes(needle),
  );
}

function documentHit(row: DocumentSearchRow): SearchHit {
  return {
    type: SearchHitType.enum.document,
    project: row.project,
    documentId: row.id,
    documentKind: row.type,
  };
}

function itemHit(row: AnchorSearchRow): SearchHit {
  return {
    type: SearchHitType.enum.item,
    project: { key: row.projectKey, name: row.projectName },
    documentId: row.documentId,
    documentKind: PlanningKind.parse(row.documentKind),
    itemKey: row.itemKey,
    anchorKind: AnchorKind.parse(row.anchorKind),
    label: row.label,
    code: row.code,
  };
}

/** 문서 → 항목 순으로 지금 프로젝트 · 다른 프로젝트 묶음을 만든다(F01 · F02 결정 1) */
export function groupHits(
  currentProjectKey: string | undefined,
  documents: readonly DocumentSearchRow[],
  anchors: readonly AnchorSearchRow[],
): SearchResult {
  const isCurrent = (hit: SearchHit) => hit.project.key === currentProjectKey;
  const hits = [...documents.map(documentHit), ...anchors.map(itemHit)];
  return {
    current: hits.filter(isCurrent).slice(0, SEARCH_GROUP_LIMIT),
    others: hits.filter((hit) => !isCurrent(hit)).slice(0, SEARCH_GROUP_LIMIT),
  };
}
