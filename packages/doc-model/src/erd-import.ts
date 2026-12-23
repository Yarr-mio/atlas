import type * as Y from 'yjs';
import { generateNKeysBetween } from 'fractional-indexing';
import { type CanvasRect, setCanvasRect } from './canvas.ts';
import { appendItems, deleteItem, updateItem } from './commands.ts';
import { ErdImportChangeKind } from './erd-import-changes.ts';
import type { ErdImportPlan } from './erd-import-plan.ts';
import { selectItems } from './selectors.ts';
import { itemsOf, ItemKey } from './structure.ts';

const { Added, Updated, Deleted } = ErdImportChangeKind;

/** 묶음마다 항목을 넘긴 순서대로 다시 놓는다. 다른 부모의 항목 순서와는 상관없다 */
function reorder(doc: Y.Doc, orders: ErdImportPlan['orders']): void {
  const ids = orders.flat();
  if (ids.length === 0) {
    return;
  }
  const last = selectItems(doc).at(-1)?.pos ?? null;
  const keys = generateNKeysBetween(last, null, ids.length);
  ids.forEach((id, index) => {
    itemsOf(doc)
      .get(id)
      ?.set(ItemKey.Pos, keys[index] ?? '');
  });
}

/**
 * 가져오기 계획(planErdImport)을 한 번에 반영한다. 한 트랜잭션이라 ⌘Z 한 번에 돌아온다.
 * spots는 새 테이블 id → 캔버스 자리
 */
export function applyErdImport(
  doc: Y.Doc,
  { changes, orders }: ErdImportPlan,
  spots: ReadonlyMap<string, CanvasRect>,
  origin?: unknown,
): void {
  doc.transact(() => {
    appendItems(
      doc,
      changes
        .filter(({ kind }) => kind === Added)
        .map(({ id, type, cells }) => ({ id, fields: { type, ...cells } })),
    );
    for (const [id, rect] of spots) {
      setCanvasRect(doc, id, rect);
    }
    for (const { kind, id, cells } of changes) {
      if (kind === Updated) {
        updateItem(doc, id, cells);
      } else if (kind === Deleted) {
        deleteItem(doc, id);
      }
    }
    reorder(doc, orders);
  }, origin);
}
