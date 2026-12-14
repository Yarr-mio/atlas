import { insertItem, selectItem, updateItem } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createDocUndoManager } from '@/shared/undo/doc-undo-manager';

const REMOTE = 'remote';

/** 나와 팀원 두 문서. sync()를 부를 때만 주고받는다 */
function pair() {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  const origin = {};
  const undo = createDocUndoManager(mine, origin);
  const sync = () => {
    Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine), REMOTE);
    Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs), REMOTE);
  };
  return { mine, theirs, origin, undo, sync };
}

describe('createDocUndoManager (C-10)', () => {
  it('내 변경만 되돌리고 팀원 변경은 스택에 없다', () => {
    const s = pair();
    insertItem(s.theirs, { id: 'a', fields: { title: '팀원' } });
    s.sync();
    updateItem(s.mine, 'a', { body: '나' }, s.origin);
    s.undo.undo();
    expect(selectItem(s.mine, 'a')?.fields).toEqual({ title: '팀원' });
    s.undo.undo();
    expect(selectItem(s.mine, 'a')?.fields).toEqual({ title: '팀원' });
  });

  it('origin 없는 쓰기는 되돌리지 않는다', () => {
    const s = pair();
    insertItem(s.mine, { id: 'a', fields: { title: '서버' } });
    s.undo.undo();
    expect(selectItem(s.mine, 'a')).toBeDefined();
  });

  it('내가 고친 칸을 팀원이 다시 고쳤으면 건너뛴다', () => {
    const s = pair();
    insertItem(s.theirs, { id: 'a', fields: { title: '처음' } });
    s.sync();
    updateItem(s.mine, 'a', { title: '나' }, s.origin);
    s.sync();
    updateItem(s.theirs, 'a', { title: '팀원' });
    s.sync();
    s.undo.undo();
    expect(selectItem(s.mine, 'a')?.fields.title).toBe('팀원');
  });

  it('내가 만든 항목을 팀원이 고쳤으면 지우지 않는다', () => {
    const s = pair();
    insertItem(s.mine, { id: 'a', fields: { title: '나' } }, s.origin);
    s.sync();
    updateItem(s.theirs, 'a', { body: '팀원' });
    s.sync();
    s.undo.undo();
    expect(selectItem(s.mine, 'a')?.fields).toEqual({
      title: '나',
      body: '팀원',
    });
  });

  it('아무도 손대지 않은 내 항목은 지우고 다시 하기로 살린다', () => {
    const s = pair();
    insertItem(s.mine, { id: 'a', fields: { title: '나' } }, s.origin);
    s.undo.undo();
    expect(selectItem(s.mine, 'a')).toBeUndefined();
    s.undo.redo();
    expect(selectItem(s.mine, 'a')?.fields.title).toBe('나');
  });
});
