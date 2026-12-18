import type * as Y from 'yjs';
import type { UndoOrigin } from '@/shared/undo/doc-undo-manager';

/** 문서 화면이 연 UndoManager. origin으로 찾는다 */
const managers = new WeakMap<UndoOrigin, Y.UndoManager>();

export function registerUndoManager(
  origin: UndoOrigin,
  manager: Y.UndoManager,
): () => void {
  managers.set(origin, manager);
  return () => {
    if (managers.get(origin) === manager) {
      managers.delete(origin);
    }
  };
}

export function managerOf(origin: UndoOrigin): Y.UndoManager | undefined {
  return managers.get(origin);
}

/**
 * write를 ⌘Z 한 번 단위로 떼어 쓴다. Yjs는 잇달아 온 변경(500ms 안)을 한 번에 묶는데,
 * 그리기처럼 매번 따로 되돌려야 하는 변경은 앞뒤를 끊는다
 */
export function asUndoStep<T>(origin: UndoOrigin, write: () => T): T {
  const manager = managers.get(origin);
  manager?.stopCapturing();
  const result = write();
  manager?.stopCapturing();
  return result;
}
