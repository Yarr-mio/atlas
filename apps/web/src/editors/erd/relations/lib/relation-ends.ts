import type { ErdRelationView } from '@polaris/doc-model';
import { ERD_CARDINALITY_LABEL, ErdCardinality } from '@polaris/schema';
import type {
  CanvasConnection,
  CanvasEdgeView,
  CanvasSideHandles,
} from '@/editors/canvas';
import type { ErdModel } from '@/editors/erd/lib/erd-model';

const LEFT_SUFFIX = ':left';
const RIGHT_SUFFIX = ':right';
const DROP_SUFFIX = ':drop';
const SUFFIX = /:(?:left|right|drop)$/;
const MANY_TO_ONE_LABEL = 'N:1';

/** 관계의 두 끝(컬럼 id). from은 1 쪽(가리켜지는 키), to는 N 쪽(외래키) */
export interface RelationEnds {
  readonly from: string;
  readonly to: string;
}

/** 컬럼 줄 양옆 연결점. 선은 상대 테이블을 향한 쪽을 쓴다 */
export const columnHandles = (columnId: string): CanvasSideHandles => ({
  left: `${columnId}${LEFT_SUFFIX}`,
  right: `${columnId}${RIGHT_SUFFIX}`,
});

/** 끄는 선을 놓는 자리(컬럼 줄 전체) */
export const columnDropHandle = (columnId: string) =>
  `${columnId}${DROP_SUFFIX}`;

const columnOf = (handle: string) => handle.replace(SUFFIX, '');

function columnById(model: ErdModel, columnId: string) {
  return model.cards
    .get(model.tableOf.get(columnId) ?? '')
    ?.columns.find(({ id }) => id === columnId);
}

const joins = (relation: RelationEnds, a: string, b: string) =>
  (relation.from === a && relation.to === b) ||
  (relation.from === b && relation.to === a);

/**
 * 두 컬럼을 이을 때의 방향. 먼저 고른 쪽이 1이고, 나중에 고른 쪽만 PK면 그쪽이 1이다
 * (외래키에서 상대 PK로 끌어도 같은 관계가 된다). 이을 수 없으면 null: 같은 컬럼 · 이미 이은 쌍 · 지운 컬럼
 */
export function relationEnds(
  model: ErdModel,
  start: string,
  end: string,
): RelationEnds | null {
  const first = columnById(model, start);
  const second = columnById(model, end);
  const linked = model.relations.some((each) => joins(each, start, end));
  if (!first || !second || start === end || linked) {
    return null;
  }
  return second.pk && !first.pk
    ? { from: end, to: start }
    : { from: start, to: end };
}

/** 캔버스에서 이은 두 연결점 → 관계의 두 끝 */
export function connectionEnds(
  model: ErdModel,
  { sourceHandle, targetHandle }: CanvasConnection,
): RelationEnds | null {
  return sourceHandle === null || targetHandle === null
    ? null
    : relationEnds(model, columnOf(sourceHandle), columnOf(targetHandle));
}

/** 선 가운데 글자. 왼쪽 → 오른쪽으로 읽히게, 1 쪽 테이블이 오른쪽에 있으면 `N:1` */
export function cardinalityText(
  { cardinality }: Pick<ErdRelationView, 'cardinality'>,
  oneIsOnRight: boolean,
): string {
  return oneIsOnRight && cardinality === ErdCardinality.enum.one_to_many
    ? MANY_TO_ONE_LABEL
    : ERD_CARDINALITY_LABEL[cardinality];
}

/** 관계선 → 캔버스 선. leftOf는 테이블 id → 가로 자리 */
export function relationEdge(
  relation: ErdRelationView,
  model: ErdModel,
  leftOf: ReadonlyMap<string, number>,
): CanvasEdgeView {
  const source = model.tableOf.get(relation.from) ?? '';
  const target = model.tableOf.get(relation.to) ?? '';
  const oneIsOnRight = (leftOf.get(source) ?? 0) > (leftOf.get(target) ?? 0);
  return {
    id: relation.id,
    source,
    sourceHandle: columnHandles(relation.from),
    target,
    targetHandle: columnHandles(relation.to),
    label: cardinalityText(relation, oneIsOnRight),
  };
}
