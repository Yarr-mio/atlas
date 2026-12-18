import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo/doc-undo-manager';
import { UndoAction } from '@/shared/undo/undo-shortcut';
import { managerOf } from '@/shared/undo/undo-steps';

type MarkListener = () => void;

interface PoppedStep {
  stackItem: { meta: Map<unknown, unknown> };
  type: UndoAction;
}

/** origin마다 표시 이름 → ⌘Z로 그 표시가 든 단계를 되돌릴 때 부를 함수 */
const listeners = new WeakMap<UndoOrigin, Map<string, Set<MarkListener>>>();

/** 방금 origin으로 쓴 변경이 든 ⌘Z 단계에 표시를 단다 */
export function markUndoStep(origin: UndoOrigin, mark: string): void {
  managerOf(origin)?.undoStack.at(-1)?.meta.set(mark, true);
}

/** ⌘Z로 mark가 든 단계를 되돌릴 때마다 listener를 한 번 부른다. ⌘⇧Z에는 부르지 않는다 */
export function onUndoMark(
  origin: UndoOrigin,
  mark: string,
  listener: MarkListener,
): () => void {
  const byMark = listeners.get(origin) ?? new Map<string, Set<MarkListener>>();
  listeners.set(origin, byMark);
  const marked = byMark.get(mark) ?? new Set<MarkListener>();
  byMark.set(mark, marked);
  marked.add(listener);
  return () => {
    marked.delete(listener);
  };
}

/** useDocUndo가 연 manager에 이어, ⌘Z로 꺼낸 단계의 표시마다 구독자를 부른다 */
export function notifyUndoMarks(
  origin: UndoOrigin,
  manager: Y.UndoManager,
): () => void {
  const onPopped = ({ stackItem, type }: PoppedStep) => {
    if (type !== UndoAction.Undo) {
      return;
    }
    const byMark = listeners.get(origin);
    for (const mark of stackItem.meta.keys()) {
      if (typeof mark === 'string') {
        byMark?.get(mark)?.forEach((listener) => listener());
      }
    }
  };
  manager.on('stack-item-popped', onPopped);
  return () => manager.off('stack-item-popped', onPopped);
}
