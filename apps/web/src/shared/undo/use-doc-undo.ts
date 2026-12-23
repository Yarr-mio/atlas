import { type RefObject, useEffect, useMemo } from 'react';
import type * as Y from 'yjs';
import {
  createDocUndoManager,
  type DependentsOf,
  type UndoOrigin,
} from '@/shared/undo/doc-undo-manager';
import {
  isOutsideTextField,
  UndoAction,
  undoActionOf,
} from '@/shared/undo/undo-shortcut';
import { notifyUndoMarks } from '@/shared/undo/undo-marks';
import { onUndoReset } from '@/shared/undo/undo-resets';
import { registerUndoManager } from '@/shared/undo/undo-steps';

/**
 * 문서를 여는 동안 ⌘Z / ⌘⇧Z로 내 변경을 되돌린다(C-10, 버튼 없음).
 * 돌려준 origin을 doc-model 명령에 넘긴 변경만 되돌린다. scope 밖 입력칸의 단축키는 건드리지 않는다.
 * dependentsOf(모듈 수준 함수)를 넘기면 팀원의 항목이 딸린 내 항목은 추가를 되돌려도 남는다.
 * 서버가 내용을 갈아 끼우면(버전 복원) 스택을 비워 ⌘Z로 그 전 내용이 돌아오지 않게 한다
 */
export function useDocUndo(
  doc: Y.Doc,
  scope: RefObject<Element | null>,
  dependentsOf?: DependentsOf,
): UndoOrigin {
  const origin = useMemo<UndoOrigin>(() => ({ doc: doc.guid }), [doc]);

  useEffect(() => {
    const manager = createDocUndoManager(doc, origin, dependentsOf);
    const unregister = registerUndoManager(origin, manager);
    const unnotify = notifyUndoMarks(origin, manager);
    const unreset = onUndoReset(doc, () => manager.clear());
    const onKeyDown = (event: KeyboardEvent) => {
      const action = undoActionOf(event);
      if (
        action === null ||
        event.defaultPrevented ||
        isOutsideTextField(event.target, scope.current)
      ) {
        return;
      }
      event.preventDefault();
      if (action === UndoAction.Undo) {
        manager.undo();
      } else {
        manager.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      unreset();
      unnotify();
      unregister();
      manager.destroy();
    };
  }, [doc, origin, scope, dependentsOf]);

  return origin;
}
