import { PolicyItemType, PolicyRelationKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { isLive, PolicyKey, typeOf } from './policy-structure.ts';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

/** 관계선 한쪽 끝: 표 id 또는 행 id와 그것이 놓인 표(캔버스 노드) */
export interface PolicyRelationEnd {
  readonly id: string;
  readonly table: string;
}

export interface PolicyRelationBend {
  readonly x: number;
  readonly y: number;
}

export interface PolicyRelationView {
  readonly id: string;
  readonly kind: PolicyRelationKind;
  readonly from: PolicyRelationEnd;
  readonly to: PolicyRelationEnd;
  readonly title: string;
  readonly bend?: PolicyRelationBend;
  readonly labelAt?: number;
}

/** 살아 있는 표 · 행(행 → 표). 끝이 여기 없는 관계선은 보이지 않는다 */
export interface RelationEnds {
  readonly tables: ReadonlySet<string>;
  readonly rows: ReadonlyMap<string, string>;
}

export function relationEnds(doc: Y.Doc): RelationEnds {
  const tables = new Set<string>();
  const rows = new Map<string, string>();
  for (const [id, item] of itemsOf(doc).entries()) {
    if (!isLive(item)) {
      continue;
    }
    const type = typeOf(item);
    if (type === PolicyItemType.enum.policy_table) {
      tables.add(id);
    } else if (type === PolicyItemType.enum.policy_row) {
      rows.set(id, String(item.get(PolicyKey.Table)));
    }
  }
  return { tables, rows };
}

export function endOf(
  ends: RelationEnds,
  kind: PolicyRelationKind,
  id: string,
): PolicyRelationEnd | undefined {
  const table = kind === PolicyRelationKind.enum.table ? id : ends.rows.get(id);
  return table !== undefined && ends.tables.has(table)
    ? { id, table }
    : undefined;
}

const numberAt = (item: ItemMap, key: string): number | undefined => {
  const value = item.get(key);
  return typeof value === 'number' ? value : undefined;
};

function shapeOf(item: ItemMap): Pick<PolicyRelationView, 'bend' | 'labelAt'> {
  const x = numberAt(item, PolicyKey.BendX);
  const y = numberAt(item, PolicyKey.BendY);
  const labelAt = numberAt(item, PolicyKey.LabelAt);
  return {
    ...(x === undefined || y === undefined ? {} : { bend: { x, y } }),
    ...(labelAt === undefined ? {} : { labelAt }),
  };
}

function toRelation(
  id: string,
  item: ItemMap,
  ends: RelationEnds,
): (PolicyRelationView & { pos: string }) | undefined {
  const kind = PolicyRelationKind.safeParse(item.get(PolicyKey.Kind));
  if (!kind.success) {
    return undefined;
  }
  const from = endOf(ends, kind.data, String(item.get(PolicyKey.From)));
  const to = endOf(ends, kind.data, String(item.get(PolicyKey.To)));
  if (!from || !to) {
    return undefined;
  }
  const title = item.get(PolicyKey.Title);
  return {
    id,
    pos: String(item.get(ItemKey.Pos)),
    kind: kind.data,
    from,
    to,
    title: typeof title === 'string' ? title : '',
    ...shapeOf(item),
  };
}

/** 보이는 관계선(두 끝이 살아 있는 것)을 항목 순서로(POL-7 · 8) */
export function selectPolicyRelations(doc: Y.Doc): PolicyRelationView[] {
  const ends = relationEnds(doc);
  const relations: (PolicyRelationView & { pos: string })[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (isLive(item) && typeOf(item) === PolicyItemType.enum.policy_relation) {
      const relation = toRelation(id, item, ends);
      if (relation) {
        relations.push(relation);
      }
    }
  }
  return relations
    .sort((a, b) => (a.pos === b.pos ? 0 : a.pos < b.pos ? -1 : 1))
    .map(({ pos: _pos, ...relation }) => relation);
}
