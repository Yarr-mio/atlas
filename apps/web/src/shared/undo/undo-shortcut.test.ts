import { describe, expect, it } from 'vitest';
import { UndoAction, undoActionOf } from '@/shared/undo/undo-shortcut';

const KEY = {
  key: 'z',
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  isComposing: false,
};

describe('undoActionOf (C-10)', () => {
  it.each([
    [{ metaKey: true }, UndoAction.Undo],
    [{ ctrlKey: true }, UndoAction.Undo],
    [{ metaKey: true, shiftKey: true, key: 'Z' }, UndoAction.Redo],
    [{ ctrlKey: true, shiftKey: true, key: 'Z' }, UndoAction.Redo],
  ])('%o → %s', (patch, action) => {
    expect(undoActionOf({ ...KEY, ...patch })).toBe(action);
  });

  it.each([
    [{}],
    [{ metaKey: true, key: 'y' }],
    [{ metaKey: true, altKey: true }],
    [{ metaKey: true, isComposing: true }],
  ])('%o는 단축키가 아니다', (patch) => {
    expect(undoActionOf({ ...KEY, ...patch })).toBeNull();
  });
});
