import { type DocItem, IaItemType } from '@polaris/schema';
import { IaKey } from './ia-structure.ts';
import type { AnchorSourceItem } from './policy-projection.ts';
import { ItemKey } from './structure.ts';

/** 부모 · 순서는 구조라서 바뀌어도 "재검토 필요"를 띄우지 않는다 */
const STRUCTURE_KEYS: ReadonlySet<string> = new Set([
  ItemKey.Pos,
  ItemKey.Deleted,
  IaKey.Parent,
]);

function titleOf(item: DocItem): string {
  const title = item[IaKey.Title];
  return typeof title === 'string' ? title : '';
}

/** IA는 노드만 anchor다(저장 노트 "문서 타입별 데이터 위치"). 이름은 항목 이름, 코드는 없다 */
export function iaAnchorItems(
  items: Readonly<Record<string, DocItem>>,
): AnchorSourceItem[] {
  return Object.entries(items)
    .filter(([, item]) => item[IaKey.Type] === IaItemType.enum.ia_node)
    .map(([itemKey, item]) => ({
      itemKey,
      label: titleOf(item),
      code: null,
      deleted: item.deleted === true,
      fields: Object.fromEntries(
        Object.entries(item).filter(([key]) => !STRUCTURE_KEYS.has(key)),
      ),
    }));
}
