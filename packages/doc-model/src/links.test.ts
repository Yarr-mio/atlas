import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { linkItems, unlinkItems } from './link-commands.ts';
import { onLocalLinkChange } from './links.ts';
import { addPrdRow } from './prd-table.ts';
import { ensureSchemaVersion } from './structure.ts';

const ORIGIN = 'test';
const REMOTE = 'remote';
const LINK = {
  source: '00000000-0000-4000-8000-0000000000aa',
  targetDocument: '00000000-0000-4000-8000-0000000000bb',
  targetItem: '00000000-0000-4000-8000-0000000000cc',
};

function newDoc() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

describe('onLocalLinkChange (POL-13 투영 전 연결)', () => {
  it('이 화면의 연결 추가 · 끊기 · ⌘Z에 부르고, 다른 항목 편집 · 서버에서 받은 연결에는 부르지 않는다', () => {
    const doc = newDoc();
    const undo = new Y.UndoManager(doc, { trackedOrigins: new Set([ORIGIN]) });
    const listener = vi.fn();
    const stop = onLocalLinkChange(doc, listener);

    addPrdRow(doc, 'functional', ORIGIN);
    expect(listener).not.toHaveBeenCalled();

    const remote = newDoc();
    linkItems(remote, LINK);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote), REMOTE);
    expect(listener).not.toHaveBeenCalled();

    unlinkItems(doc, LINK, ORIGIN);
    expect(listener).toHaveBeenCalledTimes(1);
    undo.undo();
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    linkItems(doc, { ...LINK, targetItem: LINK.source }, ORIGIN);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
