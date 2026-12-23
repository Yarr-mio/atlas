import type { ErdRelationView } from './erd-view.ts';

/** 외래키 컬럼 id → 그 컬럼의 관계선. 외래키는 관계선의 to다(RelationCells). N:M도 to에 둔다 */
export function relationsByForeignKey(
  relations: readonly ErdRelationView[],
): ReadonlyMap<string, readonly ErdRelationView[]> {
  const byKey = new Map<string, ErdRelationView[]>();
  for (const relation of relations) {
    const own = byKey.get(relation.to);
    if (own) {
      own.push(relation);
    } else {
      byKey.set(relation.to, [relation]);
    }
  }
  return byKey;
}
