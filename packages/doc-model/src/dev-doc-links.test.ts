import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { devDocIdOf, devDocTarget } from './dev-doc-links.ts';
import { linkItems, unlinkItems } from './link-commands.ts';
import { selectLinks } from './links.ts';
import { addPrdRow } from './prd-table.ts';
import { restoreState } from './restore-state.ts';
import { ensureSchemaVersion } from './structure.ts';

const ORIGIN = 'test';
const DEV_DOC = '00000000-0000-4000-8000-0000000000dd';
const OTHER_DEV_DOC = '00000000-0000-4000-8000-0000000000ee';

function prdDoc() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const fr = addPrdRow(doc, 'functional', ORIGIN);
  const undo = new Y.UndoManager(doc, { trackedOrigins: new Set([ORIGIN]) });
  return { doc, fr, undo };
}

const devDocs = (doc: Y.Doc) => selectLinks(doc).map(devDocIdOf);

describe('기획 항목 → 개발 문서 연결 (알림 노트 6절)', () => {
  it('두 칸에 개발 문서 id를 넣고, 기획 항목 연결과 구분한다', () => {
    const { doc, fr } = prdDoc();
    expect(linkItems(doc, { source: fr, ...devDocTarget(DEV_DOC) })).toBe(true);
    expect(linkItems(doc, { source: fr, ...devDocTarget(DEV_DOC) })).toBe(
      false,
    );
    linkItems(doc, {
      source: fr,
      targetDocument: OTHER_DEV_DOC,
      targetItem: fr,
    });
    expect(devDocs(doc)).toEqual(expect.arrayContaining([DEV_DOC, null]));
    expect(selectLinks(doc)).toHaveLength(2);
  });

  it('연결 · 해제가 ⌘Z로 돌아온다', () => {
    const { doc, fr, undo } = prdDoc();
    const pair = { source: fr, ...devDocTarget(DEV_DOC) };
    linkItems(doc, pair, ORIGIN);
    undo.stopCapturing();
    unlinkItems(doc, pair, ORIGIN);
    expect(devDocs(doc)).toEqual([]);
    undo.undo();
    expect(devDocs(doc)).toEqual([DEV_DOC]);
    undo.undo();
    expect(devDocs(doc)).toEqual([]);
  });

  it('태그한 상태에 함께 담기고, 복원하면 그때의 연결로 돌아간다', () => {
    const { doc, fr } = prdDoc();
    linkItems(doc, { source: fr, ...devDocTarget(DEV_DOC) });
    const tagged = Y.encodeStateAsUpdate(doc);
    unlinkItems(doc, { source: fr, ...devDocTarget(DEV_DOC) });
    linkItems(doc, { source: fr, ...devDocTarget(OTHER_DEV_DOC) });

    restoreState(doc, tagged);

    expect(devDocs(doc)).toEqual([DEV_DOC]);
  });
});
