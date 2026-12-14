import { PolicyItemType, type PolicyRelationKind } from '@polaris/schema';
import type * as Y from 'yjs';
import { deleteItem, insertItem, updateItem } from './commands.ts';
import { liveOfType } from './policy-item.ts';
import {
  endOf,
  type PolicyRelationBend,
  relationEnds,
  selectPolicyRelations,
} from './policy-relations.ts';
import { PolicyKey } from './policy-structure.ts';
import type { ItemFields } from './structure.ts';

/** 관계선 두 끝(표 관계면 표 id, 행 관계면 행 id) */
export interface PolicyRelationPair {
  readonly kind: PolicyRelationKind;
  readonly from: string;
  readonly to: string;
}

export interface AddPolicyRelationInput extends PolicyRelationPair {
  readonly title?: string;
}

const samePair = (a: PolicyRelationPair, b: PolicyRelationPair): boolean =>
  a.kind === b.kind &&
  ((a.from === b.from && a.to === b.to) ||
    (a.from === b.to && a.to === b.from));

/**
 * 이을 수 있는지(POL-7 · 8): 두 끝이 그 종류로 살아 있고, 자기 자신이 아니고,
 * 같은 쌍(방향 무관)의 관계선이 없다. 같은 표 안 두 행은 된다(DEC-07). except = 끝을 옮기는 관계선 자신
 */
export function canRelatePolicy(
  doc: Y.Doc,
  pair: PolicyRelationPair,
  except?: string,
): boolean {
  if (pair.from === pair.to) {
    return false;
  }
  const ends = relationEnds(doc);
  if (!endOf(ends, pair.kind, pair.from) || !endOf(ends, pair.kind, pair.to)) {
    return false;
  }
  return !selectPolicyRelations(doc).some(
    (relation) =>
      relation.id !== except &&
      samePair(pair, {
        kind: relation.kind,
        from: relation.from.id,
        to: relation.to.id,
      }),
  );
}

/** 관계선을 만든다. 이을 수 없으면 null */
export function addPolicyRelation(
  doc: Y.Doc,
  input: AddPolicyRelationInput,
  origin?: unknown,
): string | null {
  if (!canRelatePolicy(doc, input)) {
    return null;
  }
  const id = crypto.randomUUID();
  insertItem(
    doc,
    {
      id,
      fields: {
        [PolicyKey.Type]: PolicyItemType.enum.policy_relation,
        [PolicyKey.Kind]: input.kind,
        [PolicyKey.From]: input.from,
        [PolicyKey.To]: input.to,
        [PolicyKey.Title]: input.title ?? '',
      },
    },
    origin,
  );
  return id;
}

function relationItem(doc: Y.Doc, id: string) {
  return liveOfType(doc, id, PolicyItemType.enum.policy_relation);
}

function updateRelation(
  doc: Y.Doc,
  id: string,
  fields: ItemFields,
  origin?: unknown,
): boolean {
  return relationItem(doc, id) ? updateItem(doc, id, fields, origin) : false;
}

/** 관계 이름(POL-9 실시간 · POL-15 더블클릭) */
export function renamePolicyRelation(
  doc: Y.Doc,
  id: string,
  title: string,
  origin?: unknown,
): boolean {
  return updateRelation(doc, id, { [PolicyKey.Title]: title }, origin);
}

/** 끝을 다른 연결점으로 옮긴다(POL-15). 자기 자신 · 이미 있는 쌍 · 다른 종류면 false로 제자리 */
export function setPolicyRelationEnds(
  doc: Y.Doc,
  id: string,
  ends: Pick<PolicyRelationPair, 'from' | 'to'>,
  origin?: unknown,
): boolean {
  const item = relationItem(doc, id);
  const kind = selectPolicyRelations(doc).find(
    (relation) => relation.id === id,
  )?.kind;
  if (!item || !kind || !canRelatePolicy(doc, { kind, ...ends }, id)) {
    return false;
  }
  return updateItem(
    doc,
    id,
    { [PolicyKey.From]: ends.from, [PolicyKey.To]: ends.to },
    origin,
  );
}

export interface PolicyRelationShape {
  /** 가운데 손잡이(◆)를 옮긴 거리(캔버스 px) */
  readonly bend?: PolicyRelationBend;
  /** 이름 위치: 선 위 비율 0~1 */
  readonly labelAt?: number;
}

function shapeFields({ bend, labelAt }: PolicyRelationShape): ItemFields {
  const values = [bend?.x, bend?.y, labelAt].filter(
    (value) => value !== undefined,
  );
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error('관계선 곡선 · 이름 위치는 숫자여야 한다');
  }
  return {
    ...(bend ? { [PolicyKey.BendX]: bend.x, [PolicyKey.BendY]: bend.y } : {}),
    ...(labelAt === undefined
      ? {}
      : { [PolicyKey.LabelAt]: Math.min(1, Math.max(0, labelAt)) }),
  };
}

/** 곡선 · 이름 위치를 저장한다(POL-15) */
export function setPolicyRelationShape(
  doc: Y.Doc,
  id: string,
  shape: PolicyRelationShape,
  origin?: unknown,
): boolean {
  return updateRelation(doc, id, shapeFields(shape), origin);
}

/** 연결 삭제(POL-9 · Delete). 이어진 표 · 행은 그대로 남는다 */
export function deletePolicyRelation(
  doc: Y.Doc,
  id: string,
  origin?: unknown,
): boolean {
  return relationItem(doc, id) ? deleteItem(doc, id, origin) : false;
}
