import {
  FlowItemType,
  IaItemType,
  POLICY_CELL_PREFIX,
  PolicyItemType,
  SCREEN_DESCRIPTION_TYPE,
  ScreenSpecType,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { FlowKey } from './flow-structure.ts';
import { cellTextOf } from './policy-cell-body.ts';
import { PolicyKey } from './policy-structure.ts';
import { ScreenSpecKey } from './screen-spec.ts';
import { ScreenDescriptionKey } from './screens-descriptions.ts';
import { ScreenKey } from './screens-structure.ts';
import { isLive, type ItemMap, itemsOf } from './structure.ts';

const TYPE_KEY = 'type';

/** 상위 항목의 id를 담는 칸. 상위가 없으면 항목째 보이지 않는다(하위 항목 · 관계선 · 화살표) */
const PLACEMENT_CELLS = ['parent', 'from', 'to'] as const;

/** 상위를 다른 칸에 담는 항목. IA 하위 노드는 상위가 없으면 한 단계 위로 올라와 그대로 보인다 */
const PLACEMENT_CELLS_BY_TYPE: Readonly<Record<string, readonly string[]>> = {
  [IaItemType.enum.ia_node]: [],
  [PolicyItemType.enum.policy_row]: [PolicyKey.Table],
  [PolicyItemType.enum.policy_column]: [PolicyKey.Table],
  [PolicyItemType.enum.policy_merge]: [
    PolicyKey.Table,
    PolicyKey.RowFrom,
    PolicyKey.RowTo,
    PolicyKey.ColumnFrom,
    PolicyKey.ColumnTo,
  ],
  [FlowItemType.enum.flow_step]: [FlowKey.Flow],
  [FlowItemType.enum.flow_text]: [FlowKey.Flow],
  [FlowItemType.enum.flow_memo]: [FlowKey.Flow],
  [FlowItemType.enum.flow_edge]: [FlowKey.Flow, FlowKey.From, FlowKey.To],
  [SCREEN_DESCRIPTION_TYPE]: [ScreenDescriptionKey.Target],
  [ScreenSpecType.enum.screen_state]: [ScreenSpecKey.Owner],
  [ScreenSpecType.enum.policy_use]: [ScreenSpecKey.Owner],
  [ScreenSpecType.enum.feature_use]: [
    ScreenSpecKey.Feature,
    ScreenSpecKey.Target,
  ],
  [ScreenSpecType.enum.acceptance_criterion]: [ScreenSpecKey.Feature],
};

/** 고른 항목의 id를 담는 칸. 고른 항목이 없으면 값이 빈다(API 명세의 공용 스키마 · 클릭하면 이동할 화면) */
const CHOICE_CELLS = [
  'requestSchema',
  'schema',
  'ref',
  ScreenKey.ClickTarget,
] as const;

type Ids = ReadonlySet<string>;

const idsIn = (item: ItemMap, cells: readonly string[]): string[] =>
  cells.flatMap((cell) => {
    const id = item.get(cell);
    return typeof id === 'string' ? [id] : [];
  });

const placementsOf = (item: ItemMap): string[] =>
  idsIn(
    item,
    PLACEMENT_CELLS_BY_TYPE[String(item.get(TYPE_KEY))] ?? PLACEMENT_CELLS,
  );

/** 칸 이름이 `앞글자 + id`면 그 id, 아니면 빈 글자 */
const idAfter = (key: string, prefix: string): string =>
  key.startsWith(prefix) ? key.slice(prefix.length) : '';

/** ids 가운데 이 항목이 값으로 쓰는 것이 있는지: 고른 스키마 · 에러 코드, 글을 쓴 정책 열 */
function usesAny(item: ItemMap, ids: Ids): boolean {
  if (idsIn(item, CHOICE_CELLS).some((id) => ids.has(id))) {
    return true;
  }
  return [...item.keys()].some((key) => {
    const errorCode = idAfter(key, SetCellPrefix.Error);
    const column = idAfter(key, POLICY_CELL_PREFIX);
    return (
      (ids.has(errorCode) && item.get(key) === true) ||
      (ids.has(column) && cellTextOf(item, column) !== '')
    );
  });
}

/**
 * ids가 없어지면 함께 보이지 않게 되거나 값이 비는 항목의 id. ids는 이미 지웠어도 된다.
 * 그 전부터 보이지 않던 항목(다른 상위가 지워진 것)은 세지 않는다
 */
export function visibleDependents(doc: Y.Doc, ids: Ids): string[] {
  const items = itemsOf(doc);
  const isShown = (id: string, seen: Ids = new Set()): boolean => {
    if (ids.has(id) || seen.has(id)) {
      return true;
    }
    const item = items.get(id);
    return (
      item !== undefined &&
      isLive(item) &&
      placementsOf(item).every((upper) =>
        isShown(upper, new Set([...seen, id])),
      )
    );
  };
  const depends = (item: ItemMap): boolean =>
    placementsOf(item).some((upper) => ids.has(upper)) || usesAny(item, ids);
  return [...items.entries()].flatMap(([id, item]) =>
    !ids.has(id) && depends(item) && isShown(id) ? [id] : [],
  );
}
