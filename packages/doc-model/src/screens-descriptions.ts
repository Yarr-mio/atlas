import {
  ImageRegion,
  SCREEN_DESCRIPTION_TYPE,
  ScreenNodeType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { ScreenKey } from './screens-structure.ts';
import {
  screenDescendants,
  type ScreenNodeView,
  selectScreenNodes,
} from './screens-tree.ts';
import {
  byPos,
  isLive,
  type ItemMap,
  itemsOf,
  ItemKey,
  textAt,
} from './structure.ts';

/** 디스크립션 칸 이름(@polaris/schema ScreenDescriptionItem과 같다). 종류 칸은 ScreenKey.Type */
export const ScreenDescriptionKey = {
  Target: 'target',
  Title: 'title',
  Body: 'body',
  RegionLeft: 'regionLeft',
  RegionTop: 'regionTop',
  RegionWidth: 'regionWidth',
  RegionHeight: 'regionHeight',
} as const;

/** 이미지 영역 칸(SP-5): 영역 값 이름 → 저장 칸 */
export const REGION_KEYS = {
  left: ScreenDescriptionKey.RegionLeft,
  top: ScreenDescriptionKey.RegionTop,
  width: ScreenDescriptionKey.RegionWidth,
  height: ScreenDescriptionKey.RegionHeight,
} as const satisfies Record<keyof ImageRegion, string>;

/** 화면이 그리는 디스크립션 */
export interface ScreenDescriptionView {
  readonly id: string;
  /** 붙은 노드 */
  readonly target: string;
  readonly title: string;
  readonly body: string;
  /** 번호를 이어 매기는 최상위 프레임. 프레임 밖 요소면 null */
  readonly frame: string | null;
  /** 요소 디스크립션 번호(1부터, 같은 프레임 안에서 이어진다). 화면 디스크립션은 null(핀 없음) */
  readonly number: number | null;
  /** 이미지 일부를 가리키는 영역(SP-5). 없으면 이미지 전체 */
  readonly region: ImageRegion | null;
}

/** 디스크립션 항목인지 */
export function isScreenDescription(item: ItemMap): boolean {
  return item.get(ScreenKey.Type) === SCREEN_DESCRIPTION_TYPE;
}

/** 저장된 이미지 영역. 칸이 모자라거나 맞지 않으면 null */
function regionOf(item: ItemMap): ImageRegion | null {
  const region = ImageRegion.safeParse({
    left: item.get(REGION_KEYS.left),
    top: item.get(REGION_KEYS.top),
    width: item.get(REGION_KEYS.width),
    height: item.get(REGION_KEYS.height),
  });
  return region.success ? region.data : null;
}

/**
 * 노드가 속한 최상위 노드가 프레임이면 그 프레임(자기 자신 포함), 아니면 null. 디스크립션 번호 범위 · 연결 명세의
 * "같은 화면"이 이 규칙을 함께 쓴다
 */
export function rootFrame(
  byId: ReadonlyMap<string, ScreenNodeView>,
  id: string,
): string | null {
  let node = byId.get(id);
  while (node?.parent) {
    node = byId.get(node.parent);
  }
  return node?.type === ScreenNodeType.enum.frame ? node.id : null;
}

/** 최상위 프레임이라 화면 디스크립션(핀 없음)이 붙는 노드인지 */
export function isScreenNode(node: ScreenNodeView): boolean {
  return node.type === ScreenNodeType.enum.frame && node.parent === null;
}

interface Stored {
  readonly id: string;
  readonly pos: string;
  readonly item: ItemMap;
  readonly target: ScreenNodeView;
}

function storedDescriptions(
  doc: Y.Doc,
  byId: ReadonlyMap<string, ScreenNodeView>,
): Stored[] {
  const found: Stored[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    const target = byId.get(textAt(item, ScreenDescriptionKey.Target));
    if (isScreenDescription(item) && isLive(item) && target) {
      found.push({ id, pos: textAt(item, ItemKey.Pos), item, target });
    }
  }
  return found.sort(byPos);
}

/**
 * 살아 있는 노드에 붙은 살아 있는 디스크립션을 만든 순서(pos)로. 요소 디스크립션 번호는 최상위 프레임마다
 * (프레임 밖 요소끼리도 따로) 1부터 이어 매기고, 지우면 다시 매긴다(빈 번호를 남기지 않는다).
 * 대상 노드가 지워진 디스크립션(동시 편집으로 남은 것)은 뺀다
 */
export function screenDescriptionsOf(
  doc: Y.Doc,
  nodes: readonly ScreenNodeView[],
): ScreenDescriptionView[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const counts = new Map<string | null, number>();
  return storedDescriptions(doc, byId).map(({ id, item, target }) => {
    const frame = rootFrame(byId, target.id);
    const pinned = !isScreenNode(target);
    const number = pinned ? (counts.get(frame) ?? 0) + 1 : null;
    if (number !== null) {
      counts.set(frame, number);
    }
    return {
      id,
      target: target.id,
      title: textAt(item, ScreenDescriptionKey.Title),
      body: textAt(item, ScreenDescriptionKey.Body),
      frame,
      number,
      region: regionOf(item),
    };
  });
}

/** 문서의 디스크립션(useDocSelector용). 노드를 이미 읽었으면 screenDescriptionsOf */
export function selectScreenDescriptions(doc: Y.Doc): ScreenDescriptionView[] {
  return screenDescriptionsOf(doc, selectScreenNodes(doc));
}

/** 그 노드에 붙은 디스크립션(요소 패널), 번호 순 */
export function descriptionsOfNode(
  descriptions: readonly ScreenDescriptionView[],
  nodeId: string,
): ScreenDescriptionView[] {
  return descriptions.filter((description) => description.target === nodeId);
}

/**
 * 최상위 프레임 하나의 디스크립션(프레임 패널 · 스토리보드 카드): 화면 디스크립션(번호 없음)이 먼저,
 * 그 뒤 안쪽 요소 디스크립션이 번호 순
 */
export function descriptionsOfFrame(
  descriptions: readonly ScreenDescriptionView[],
  frameId: string,
): ScreenDescriptionView[] {
  const inFrame = descriptions.filter(
    (description) => description.frame === frameId,
  );
  return [
    ...inFrame.filter((description) => description.number === null),
    ...inFrame.filter((description) => description.number !== null),
  ];
}

/** 그 노드에 요소 디스크립션을 더하면 붙을 다음 번호. 최상위 프레임(화면 디스크립션)이면 null */
export function nextPinNumber(
  descriptions: readonly ScreenDescriptionView[],
  nodes: readonly ScreenNodeView[],
  nodeId: string,
): number | null {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const node = byId.get(nodeId);
  if (!node || isScreenNode(node)) {
    return null;
  }
  const frame = rootFrame(byId, nodeId);
  return (
    descriptions.filter(
      (description) =>
        description.frame === frame && description.number !== null,
    ).length + 1
  );
}

/** 고른 노드나 그 하위에 디스크립션이 붙어 있는지(CV-21: 핀이 든 선택은 잘라낼 수 없다) */
export function hasDescriptionsWithin(
  descriptions: readonly ScreenDescriptionView[],
  nodes: readonly ScreenNodeView[],
  ids: Iterable<string>,
): boolean {
  const covered = new Set(ids);
  for (const id of [...covered]) {
    screenDescendants(nodes, id).forEach((child) => covered.add(child));
  }
  return descriptions.some((description) => covered.has(description.target));
}

/** 핀 · 목록에 보이는 번호 글자(두 자리, "01") */
const PIN_DIGITS = 2;

export function pinLabel(number: number): string {
  return String(number).padStart(PIN_DIGITS, '0');
}
