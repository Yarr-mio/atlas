import {
  AnchorKind,
  type DocItem,
  SCREEN_CONTAINER_TYPES,
  SCREEN_DESCRIPTION_TYPE,
  SCREEN_NODE_DESIGN_KEYS,
  ScreenNodeType,
} from '@polaris/schema';
import type { AnchorSourceItem } from './policy-projection.ts';
import { ScreenDescriptionKey } from './screens-descriptions.ts';
import { ScreenKey } from './screens-structure.ts';
import { ItemKey, MANAGED_ITEM_KEYS } from './structure.ts';

type Items = Readonly<Record<string, DocItem>>;

/** 배치 · 구조 · 디자인 속성은 내용이 아니라서 바뀌어도 "재검토 필요"를 띄우지 않는다 */
const NOT_CONTENT: ReadonlySet<string> = new Set([
  ...MANAGED_ITEM_KEYS,
  ...SCREEN_NODE_DESIGN_KEYS,
  ScreenKey.Parent,
  ScreenKey.Points,
]);

function textOf(item: DocItem, key: string): string {
  const value = item[key];
  return typeof value === 'string' ? value : '';
}

const isLive = (item: DocItem | undefined) =>
  item !== undefined && item.deleted !== true;

/**
 * 최상위인지: 선택 함수처럼 부모가 살아 있는 프레임 · 그룹이 아니면 최상위로 본다.
 * 함께 지운 하위는 지운 부모 아래에 그대로 있는 것으로 본다
 */
function isTopLevel(item: DocItem, items: Items): boolean {
  const parentId = item[ScreenKey.Parent];
  const parent = typeof parentId === 'string' ? items[parentId] : undefined;
  const type = ScreenNodeType.safeParse(parent?.[ScreenKey.Type]);
  const attached = parent !== undefined && (isLive(parent) || !isLive(item));
  return !attached || !type.success || !SCREEN_CONTAINER_TYPES.has(type.data);
}

function isTopFrame(item: DocItem, items: Items): boolean {
  return (
    item[ScreenKey.Type] === ScreenNodeType.enum.frame &&
    isTopLevel(item, items)
  );
}

/**
 * 항목이 든 화면(최상위 프레임) id. 화면이면 자신, 디스크립션이면 붙은 노드의 화면이다.
 * 프레임 밖에 놓인 요소와 없는 항목은 null
 */
export function containingScreen(items: Items, itemKey: string): string | null {
  const own = items[itemKey];
  let id =
    own?.[ScreenKey.Type] === SCREEN_DESCRIPTION_TYPE
      ? textOf(own, ScreenDescriptionKey.Target)
      : itemKey;
  const seen = new Set<string>();
  for (let item = items[id]; item && !seen.has(id); item = items[id]) {
    if (isTopLevel(item, items)) {
      return isTopFrame(item, items) ? id : null;
    }
    seen.add(id);
    id = textOf(item, ScreenKey.Parent);
  }
  return null;
}

function contentOf(item: DocItem): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(item).filter(([key]) => !NOT_CONTENT.has(key)),
  );
}

/** 노드 anchor: 최상위 프레임은 화면(코드 = 화면 ID), 이름 붙인 나머지 노드는 화면 요소 */
function nodeAnchors(items: Items): AnchorSourceItem[] {
  return Object.entries(items)
    .filter(
      ([, item]) => ScreenNodeType.safeParse(item[ScreenKey.Type]).success,
    )
    .filter(
      ([, item]) =>
        isTopFrame(item, items) || textOf(item, ScreenKey.Name) !== '',
    )
    .map(([itemKey, item]) => {
      const frame = isTopFrame(item, items);
      return {
        itemKey,
        kind: frame ? AnchorKind.enum.screen : AnchorKind.enum.screen_element,
        label: textOf(item, ScreenKey.Name),
        code: frame ? textOf(item, ScreenKey.ScreenId) || null : null,
        deleted: item[ItemKey.Deleted] === true,
        fields: contentOf(item),
      };
    });
}

/** 디스크립션 = 설명 핀 anchor. 이름은 제목, 비었으면 본문. 번호는 지우면 바뀌어 코드로 두지 않는다 */
function descriptionAnchors(items: Items): AnchorSourceItem[] {
  return Object.entries(items)
    .filter(([, item]) => item[ScreenKey.Type] === SCREEN_DESCRIPTION_TYPE)
    .map(([itemKey, item]) => ({
      itemKey,
      kind: AnchorKind.enum.description_pin,
      label:
        textOf(item, ScreenDescriptionKey.Title) ||
        textOf(item, ScreenDescriptionKey.Body),
      code: null,
      deleted: item[ItemKey.Deleted] === true,
      fields: contentOf(item),
    }));
}

/** 화면 설계 anchor(저장 노트 "문서 타입별 데이터 위치", TR-1): 화면 · 화면 요소 · 설명 핀 */
export function screenAnchorItems(items: Items): AnchorSourceItem[] {
  return [...nodeAnchors(items), ...descriptionAnchors(items)];
}

/** 이미지 노드가 가리키는 파일(document_asset, ERD E-9). 지운 노드는 뺀다 */
export function screenAssetIds(items: Items): string[] {
  return Object.values(items).flatMap((item) => {
    const asset = textOf(item, ScreenKey.Asset);
    return item[ScreenKey.Type] === ScreenNodeType.enum.image &&
      isLive(item) &&
      asset
      ? [asset]
      : [];
  });
}
