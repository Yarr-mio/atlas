import {
  compareVersions,
  containingScreen,
  devDocIdOf,
} from '@polaris/doc-model';
import {
  AnchorKind,
  type DocLink,
  type DocumentContent,
  LinkKind,
  type LinkTargetRef,
  type PlanningKind,
  type VersionChange,
  VersionChangeKind,
} from '@polaris/schema';
import { EMPTY_CONTENT } from '@/modules/version/empty-content.ts';

/** 견줄 두 상태. before가 null이면 앞 버전이 없는 첫 태그라 모든 항목이 바뀐 것이다(CD-20) */
export interface NoticeChange {
  before: DocumentContent | null;
  after: DocumentContent;
  documentType: PlanningKind;
}

/** 바뀐 FR · 화면 하나와 거기 연결된 개발 문서 · 다른 문서 항목(엔드포인트 · 테이블을 여기서 고른다) */
export interface ChangedItem {
  itemKey: string;
  devDocIds: string[];
  itemRefs: LinkTargetRef[];
}

export interface ChangedItems {
  /** 이 문서의 바뀐 FR · 화면 */
  items: ChangedItem[];
  /** 바뀐 정책 행 */
  policyKeys: string[];
  /** 바뀐 정책 행에서 나간 연결이 가리키는 기획 항목 */
  policyTargets: LinkTargetRef[];
}

/** 항목에서 나간 추적 연결. 태그 · 복원한 문서에서 읽고, 거기 없는(지운) 항목은 지우기 전 문서도 본다 */
function linksFrom(
  itemKey: string,
  { before, after }: NoticeChange,
): DocLink[] {
  const item = after.items[itemKey];
  const live = item !== undefined && item.deleted !== true;
  const contents = live || !before ? [after] : [after, before];
  return contents
    .flatMap(({ links }) => Object.values(links))
    .filter(
      ({ source, kind }) => source === itemKey && kind === LinkKind.enum.trace,
    );
}

/** 연결이 가리키는 문서 항목. 개발 문서로 단 연결은 뺀다 */
function itemRefsOf(links: readonly DocLink[]): LinkTargetRef[] {
  return links
    .filter((link) => devDocIdOf(link) === null)
    .map(({ targetDocument, targetItem }) => ({
      documentId: targetDocument,
      itemKey: targetItem,
    }));
}

function changedItem(itemKey: string, change: NoticeChange): ChangedItem {
  const links = linksFrom(itemKey, change);
  return {
    itemKey,
    devDocIds: [...new Set(links.flatMap((link) => devDocIdOf(link) ?? []))],
    itemRefs: itemRefsOf(links),
  };
}

/** 바뀐 항목이 속한 FR · 화면. 화면 안의 요소 · 설명이 바뀌면 그 화면이 바뀐 것이다 */
function ownerItem(
  { anchorKind, itemKey }: VersionChange,
  { before, after }: NoticeChange,
): string | null {
  switch (anchorKind) {
    case AnchorKind.enum.requirement:
    case AnchorKind.enum.screen:
      return itemKey;
    case AnchorKind.enum.screen_element:
    case AnchorKind.enum.description_pin:
      return containingScreen(
        itemKey in after.items ? after.items : (before?.items ?? {}),
        itemKey,
      );
    default:
      return null;
  }
}

/**
 * 바뀐 FR · 화면과 정책(CD-20). 버전 비교와 같은 결과를 쓰므로 숨김 칸 · 서식만 바뀐 항목은 없고,
 * 순서만 바뀐 항목은 변경이 아니라서 뺀다
 */
export function changedItems(change: NoticeChange): ChangedItems {
  const changes = compareVersions(
    change.before ?? EMPTY_CONTENT,
    change.after,
    change.documentType,
  ).filter(({ kind }) => kind !== VersionChangeKind.enum.moved);
  const itemKeys = new Set(
    changes.flatMap((changed) => ownerItem(changed, change) ?? []),
  );
  const policyKeys = changes
    .filter(({ anchorKind }) => anchorKind === AnchorKind.enum.policy_row)
    .map(({ itemKey }) => itemKey);
  return {
    items: [...itemKeys].map((itemKey) => changedItem(itemKey, change)),
    policyKeys,
    policyTargets: itemRefsOf(
      policyKeys.flatMap((itemKey) => linksFrom(itemKey, change)),
    ),
  };
}
