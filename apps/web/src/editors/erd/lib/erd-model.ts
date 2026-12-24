import {
  type ErdColumnView,
  type ErdRelationView,
  type ErdTableView,
  fixedDocDuplicates,
  selectErd,
} from '@polaris/doc-model';
import { ErdCardinality } from '@polaris/schema';
import type * as Y from 'yjs';

export interface ErdCardColumn extends ErdColumnView {
  /** 관계의 N 쪽 컬럼(외래키) */
  readonly fk: boolean;
  /** 관계선이 붙은 컬럼 */
  readonly linked: boolean;
  /** 같은 테이블에 같은 이름의 컬럼이 또 있다(두 사람이 동시에 만듦) */
  readonly duplicate: boolean;
}

/** 테이블 카드 하나가 그릴 것 */
export interface ErdCard extends Omit<ErdTableView, 'columns'> {
  readonly duplicate: boolean;
  readonly columns: readonly ErdCardColumn[];
}

export interface ErdModel {
  /** 문서 순서 */
  readonly cards: ReadonlyMap<string, ErdCard>;
  readonly relations: readonly ErdRelationView[];
  /** 컬럼 id → 테이블 id */
  readonly tableOf: ReadonlyMap<string, string>;
}

/** 외래키 컬럼: 1:N · 1:1 관계의 to 쪽. N:M은 어느 쪽도 상대를 가리키지 않는다 */
const foreignKeys = (relations: readonly ErdRelationView[]) =>
  new Set(
    relations
      .filter(
        ({ cardinality }) => cardinality !== ErdCardinality.enum.many_to_many,
      )
      .map(({ to }) => to),
  );

function modelOf(doc: Y.Doc): ErdModel {
  const { tables, relations } = selectErd(doc);
  const duplicates = fixedDocDuplicates(doc, 'erd');
  const foreign = foreignKeys(relations);
  const linked = new Set(relations.flatMap(({ from, to }) => [from, to]));
  const cards = tables.map((table): ErdCard => ({
    ...table,
    duplicate: duplicates.has(table.id),
    columns: table.columns.map((column) => ({
      ...column,
      fk: foreign.has(column.id),
      linked: linked.has(column.id),
      duplicate: duplicates.has(column.id),
    })),
  }));
  return {
    cards: new Map(cards.map((card) => [card.id, card])),
    relations,
    tableOf: new Map(
      cards.flatMap(({ id, columns }) =>
        columns.map((column) => [column.id, id] as const),
      ),
    ),
  };
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * 문서 → 화면 모델. 내용이 그대로인 카드는 앞의 객체를 그대로 돌려줘, 테이블 하나를 고칠 때
 * 나머지 카드를 다시 그리지 않는다
 */
export function createErdModelSelector(): (doc: Y.Doc) => ErdModel {
  let previous: ErdModel | null = null;
  return (doc) => {
    const next = modelOf(doc);
    const cards = new Map(
      [...next.cards].map(([id, card]) => {
        const before = previous?.cards.get(id);
        return [id, before && same(before, card) ? before : card];
      }),
    );
    previous = { ...next, cards };
    return previous;
  };
}
