import { insertItem, updateItem } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { createDocUndoManager } from '@/shared/undo/doc-undo-manager';
import {
  markUndoStep,
  notifyUndoMarks,
  onUndoMark,
} from '@/shared/undo/undo-marks';
import { asUndoStep, registerUndoManager } from '@/shared/undo/undo-steps';

const MARK = 'mark';

function setup() {
  const doc = new Y.Doc();
  const origin = {};
  const manager = createDocUndoManager(doc, origin);
  registerUndoManager(origin, manager);
  notifyUndoMarks(origin, manager);
  const listener = vi.fn();
  onUndoMark(origin, MARK, listener);
  return { doc, origin, manager, listener };
}

describe('⌘Z 단계 표시', () => {
  it('표시한 단계를 ⌘Z로 되돌릴 때만 한 번 부르고 ⌘⇧Z에는 부르지 않는다', () => {
    const { doc, origin, manager, listener } = setup();
    asUndoStep(origin, () =>
      insertItem(doc, { id: 'a', fields: { title: '표시' } }, origin),
    );
    markUndoStep(origin, MARK);
    asUndoStep(origin, () => updateItem(doc, 'a', { body: '다음' }, origin));

    manager.undo();
    expect(listener).not.toHaveBeenCalled();
    manager.undo();
    expect(listener).toHaveBeenCalledOnce();
    manager.redo();
    manager.redo();
    expect(listener).toHaveBeenCalledOnce();
  });

  it('구독을 풀면 부르지 않는다', () => {
    const { doc, origin, manager } = setup();
    const listener = vi.fn();
    const off = onUndoMark(origin, MARK, listener);
    insertItem(doc, { id: 'a', fields: { title: '표시' } }, origin);
    markUndoStep(origin, MARK);
    off();
    manager.undo();
    expect(listener).not.toHaveBeenCalled();
  });
});
