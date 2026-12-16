import {
  type DocItem,
  SCREEN_CONTAINER_TYPES,
  SCREEN_NODE_DESIGN_KEYS,
  ScreenNodeType,
} from '@polaris/schema';
import type { AnchorSourceItem } from './policy-projection.ts';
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
 * 화면 설계 anchor(저장 노트 "문서 타입별 데이터 위치"): 최상위 프레임(이름 = 화면 이름, 코드 = 화면 ID)과
 * 이름 붙인 요소(이름이 빈 칸이 아닌 노드). 디스크립션(핀)은 anchor 종류 "설명 핀"과 함께 문서 간 연결(W08 TR-1)에서 더한다
 */
export function screenAnchorItems(items: Items): AnchorSourceItem[] {
  return Object.entries(items)
    .filter(
      ([, item]) => ScreenNodeType.safeParse(item[ScreenKey.Type]).success,
    )
    .filter(
      ([, item]) =>
        isTopFrame(item, items) || textOf(item, ScreenKey.Name) !== '',
    )
    .map(([itemKey, item]) => ({
      itemKey,
      label: textOf(item, ScreenKey.Name),
      code: isTopFrame(item, items)
        ? textOf(item, ScreenKey.ScreenId) || null
        : null,
      deleted: item[ItemKey.Deleted] === true,
      fields: Object.fromEntries(
        Object.entries(item).filter(([key]) => !NOT_CONTENT.has(key)),
      ),
    }));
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
