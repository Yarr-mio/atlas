import type { DocLink, DocumentContent, PrdContent } from '@polaris/schema';
import {
  AnchorKind,
  PlanningKind,
  PRD_SECTIONS,
  type StoredAnchorKind,
} from '@polaris/schema';
import { flowAnchorItems } from './flow-projection.ts';
import { iaAnchorItems } from './ia-projection.ts';
import { prdAssetIds } from './prd.ts';
import {
  type AnchorSourceItem,
  policyAnchorItems,
} from './policy-projection.ts';
import { isPrdAnchorItem } from './prd-table.ts';
import { screenAnchorItems, screenAssetIds } from './screens-projection.ts';
import { ItemKey, MANAGED_ITEM_KEYS } from './structure.ts';

/** 문서 종류 → 항목이 투영되는 anchor 종류(저장 노트 "문서 타입별 데이터 위치") */
export const ANCHOR_KIND_OF: Readonly<Record<PlanningKind, AnchorKind>> = {
  prd: 'requirement',
  ia: 'ia_node',
  policy: 'policy_row',
  flow: 'flow_step',
  screens: 'screen',
};

/** anchor 이름 · 코드로 읽는 항목 칸 */
export const AnchorField = {
  Label: 'title',
  Code: 'code',
} as const;

export interface AnchorProjection<K extends StoredAnchorKind = AnchorKind> {
  itemKey: string;
  kind: K;
  label: string;
  code: string | null;
  deleted: boolean;
  /** content_hash 입력: 순서 · 삭제를 뺀 칸을 키 순으로 정규화한 JSON(같은 내용이면 같은 값) */
  content: string;
  /** "바뀜" 배지 판정 표시(TR-7 ②). content_hash와 달리 CSV 덮어쓰기에만 바뀐다 */
  reviewMark: string | null;
}

export interface LinkProjection extends DocLink {
  linkKey: string;
}

export interface DocumentProjection {
  anchors: AnchorProjection[];
  links: LinkProjection[];
  /** 본문이 가리키는 asset_id(document_asset, ERD E-9) */
  assets: string[];
}

/** PRD 절 → anchor(저장 노트 "문서 타입별 데이터 위치": 섹션) */
function prdSectionItems(prd: PrdContent | undefined): AnchorSourceItem[] {
  return Object.entries(prd?.sections ?? {}).map(([itemKey, section]) => ({
    itemKey,
    kind: AnchorKind.enum.section,
    label: PRD_SECTIONS[section.key].title,
    code: null,
    deleted: false,
    fields: section,
  }));
}

/** 키를 정렬한 JSON. 객체 키 순서가 달라도 같은 문자열이 된다 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

function textField(
  fields: Record<string, unknown>,
  key: string,
): string | null {
  const value = fields[key];
  return typeof value === 'string' ? value : null;
}

/** 순서 · 삭제 · 캔버스 배치를 뺀 항목 칸 */
export function contentFields(
  item: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(item).filter(([key]) => !MANAGED_ITEM_KEYS.has(key)),
  );
}

/** 항목의 anchor 이름 · 코드 */
export function anchorNameOf(item: Record<string, unknown>): {
  label: string;
  code: string | null;
} {
  return {
    label: textField(item, AnchorField.Label) ?? '',
    code: textField(item, AnchorField.Code),
  };
}

function projectAnchor(
  {
    itemKey,
    label,
    code,
    deleted,
    fields,
    kind: own,
    reviewMark,
  }: AnchorSourceItem,
  kind: AnchorKind,
): AnchorProjection {
  return {
    itemKey,
    kind: own ?? kind,
    label,
    code,
    deleted,
    content: canonicalJson(fields),
    reviewMark: reviewMark ?? null,
  };
}

type AnchorSource = (items: DocumentContent['items']) => AnchorSourceItem[];

/** 기본: 모든 항목이 anchor고 이름 · 코드는 title · code 칸 */
const allItems: AnchorSource = (items) =>
  Object.entries(items).map(([itemKey, item]) => {
    const fields = contentFields(item);
    return {
      itemKey,
      ...anchorNameOf(fields),
      deleted: item[ItemKey.Deleted] === true,
      fields,
    };
  });

/** 종류별 anchor 고르기(저장 노트 "문서 타입별 데이터 위치"). 없으면 모든 항목 */
const ANCHOR_SOURCES: Partial<Record<PlanningKind, AnchorSource>> = {
  ia: iaAnchorItems,
  policy: policyAnchorItems,
  flow: flowAnchorItems,
  screens: screenAnchorItems,
  prd: (items) =>
    allItems(items).filter((item) => isPrdAnchorItem(item.fields)),
};

/** 문서 종류별 anchor가 되는 항목(PRD 절 포함). 투영 · 버전 비교가 같은 항목을 본다 */
export function anchorSourceItems(
  content: DocumentContent,
  documentType: PlanningKind,
): AnchorSourceItem[] {
  return [
    ...(ANCHOR_SOURCES[documentType] ?? allItems)(content.items),
    ...prdSectionItems(content.prd),
  ];
}

/** 검증을 통과한 문서 JSON → anchor · 출발 링크 투영 입력(S-2 · S-3) */
export function projectDocument(
  content: DocumentContent,
  documentType: PlanningKind,
): DocumentProjection {
  const kind = ANCHOR_KIND_OF[documentType];
  return {
    anchors: anchorSourceItems(content, documentType).map((item) =>
      projectAnchor(item, kind),
    ),
    links: Object.entries(content.links).map(([linkKey, link]) => ({
      linkKey,
      ...link,
    })),
    assets: [
      ...(content.prd ? prdAssetIds(content.prd) : []),
      ...(documentType === PlanningKind.enum.screens
        ? screenAssetIds(content.items)
        : []),
    ],
  };
}
