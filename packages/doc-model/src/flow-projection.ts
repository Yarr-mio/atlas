import {
  type DocItem,
  FLOW_STEP_DESIGN_KEYS,
  FlowItemType,
} from '@polaris/schema';
import { FlowKey } from './flow-structure.ts';
import type { AnchorSourceItem } from './policy-projection.ts';
import { ItemKey, MANAGED_ITEM_KEYS } from './structure.ts';

/** 디자인 속성은 내용이 아니라서 바뀌어도 "재검토 필요"를 띄우지 않는다 */
const NOT_CONTENT: ReadonlySet<string> = new Set([
  ...MANAGED_ITEM_KEYS,
  ...FLOW_STEP_DESIGN_KEYS,
]);

function contentOf(item: DocItem): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(item).filter(([key]) => !NOT_CONTENT.has(key)),
  );
}

/** 사용자 흐름은 단계만 anchor다(저장 노트 "문서 타입별 데이터 위치"). 이름은 단계 이름, 코드는 없다 */
export function flowAnchorItems(
  items: Readonly<Record<string, DocItem>>,
): AnchorSourceItem[] {
  return Object.entries(items)
    .filter(([, item]) => item[FlowKey.Type] === FlowItemType.enum.flow_step)
    .map(([itemKey, item]) => {
      const title = item[FlowKey.Title];
      return {
        itemKey,
        label: typeof title === 'string' ? title : '',
        code: null,
        deleted: item[ItemKey.Deleted] === true,
        fields: contentOf(item),
      };
    });
}
