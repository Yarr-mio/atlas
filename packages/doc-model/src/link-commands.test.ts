import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { isLinkable, linkItems, unlinkItems } from './link-commands.ts';
import { selectLinks, traceLinksFrom } from './links.ts';
import { addPrdRow, deletePrdRow, setPrdCell } from './prd-table.ts';
import { projectDocument } from './projection.ts';
import { checkDocument } from './json.ts';
import { ensureSchemaVersion } from './structure.ts';

const ORIGIN = 'test';
const PRD_DOCUMENT = '00000000-0000-4000-8000-0000000000aa';
const POLICY_DOCUMENT = '00000000-0000-4000-8000-0000000000bb';
const POLICY_ROW = '00000000-0000-4000-8000-0000000000cc';

function prdDoc() {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  const fr1 = addPrdRow(doc, 'functional', ORIGIN);
  const fr2 = addPrdRow(doc, 'functional', ORIGIN);
  setPrdCell(doc, { rowId: fr2, column: 'title' }, '저장 취소', ORIGIN);
  const undo = new Y.UndoManager(doc, { trackedOrigins: new Set([ORIGIN]) });
  return { doc, fr1, fr2, undo };
}

const toPolicy = (source: string) => ({
  source,
  targetDocument: POLICY_DOCUMENT,
  targetItem: POLICY_ROW,
});

const toItem = (source: string, targetItem: string) => ({
  source,
  targetDocument: PRD_DOCUMENT,
  targetItem,
});

describe('isLinkable', () => {
  it('살아 있는 항목만 참이다. 지웠거나 없는 항목은 거짓이다', () => {
    const { doc, fr1, fr2 } = prdDoc();
    deletePrdRow(doc, fr1, ORIGIN);
    expect(isLinkable(doc, fr2)).toBe(true);
    expect(isLinkable(doc, fr1)).toBe(false);
    expect(isLinkable(doc, POLICY_ROW)).toBe(false);
  });
});

function anchorOf(doc: Y.Doc, itemKey: string) {
  const check = checkDocument(doc, 'prd');
  if (!check.ok) {
    throw new Error(check.paths.join(','));
  }
  return projectDocument(check.content, 'prd').anchors.find(
    (anchor) => anchor.itemKey === itemKey,
  );
}

describe('문서 간 연결 명령 (TR-1 · ADR-003)', () => {
  it('항목에서 연결을 달고 같은 쌍은 다시 달지 않으며, 목록은 그 항목 것만 보인다', () => {
    const { doc, fr1, fr2 } = prdDoc();
    expect(linkItems(doc, toPolicy(fr1), ORIGIN)).toBe(true);
    expect(linkItems(doc, toPolicy(fr1), ORIGIN)).toBe(false);
    linkItems(doc, toItem(fr1, fr2), ORIGIN);
    linkItems(doc, toPolicy(fr2), ORIGIN);
    const fromFr1 = traceLinksFrom(selectLinks(doc), fr1);
    expect(fromFr1.map((link) => link.targetItem)).toEqual([POLICY_ROW, fr2]);
    expect(traceLinksFrom(selectLinks(doc), fr2)).toHaveLength(1);
  });

  it('해제하면 그 쌍만 지우고 ⌘Z로 돌아온다', () => {
    const { doc, fr1, fr2, undo } = prdDoc();
    linkItems(doc, toPolicy(fr1), ORIGIN);
    linkItems(doc, toItem(fr1, fr2), ORIGIN);
    undo.stopCapturing();
    expect(unlinkItems(doc, toPolicy(fr1), ORIGIN)).toBe(1);
    expect(
      traceLinksFrom(selectLinks(doc), fr1).map((l) => l.targetItem),
    ).toEqual([fr2]);
    undo.undo();
    expect(
      traceLinksFrom(selectLinks(doc), fr1).map((l) => l.targetItem),
    ).toContain(POLICY_ROW);
  });

  it('순환(A→B→A)을 막지 않는다 (TR-1a)', () => {
    const { doc, fr1, fr2 } = prdDoc();
    expect(linkItems(doc, toItem(fr1, fr2), ORIGIN)).toBe(true);
    expect(linkItems(doc, toItem(fr2, fr1), ORIGIN)).toBe(true);
    expect(selectLinks(doc)).toHaveLength(2);
  });

  it('대상이 지워지면 연결은 남고 anchor는 마지막 이름 · 코드로 deleted, ⌘Z로 살아난다 (TR-5)', () => {
    const { doc, fr1, fr2, undo } = prdDoc();
    linkItems(doc, toItem(fr1, fr2), ORIGIN);
    undo.stopCapturing();
    deletePrdRow(doc, fr2, ORIGIN);
    expect(traceLinksFrom(selectLinks(doc), fr1)).toHaveLength(1);
    expect(anchorOf(doc, fr2)).toMatchObject({
      label: '저장 취소',
      code: 'FR-02',
      deleted: true,
    });
    undo.undo();
    expect(anchorOf(doc, fr2)?.deleted).toBe(false);
    expect(traceLinksFrom(selectLinks(doc), fr1)[0]?.targetItem).toBe(fr2);
  });

  it('이름 · 코드를 바꿔도 연결은 항목 ID를 따라가고, 같은 코드의 새 항목에는 붙지 않는다 (TR-4a)', () => {
    const { doc, fr1, fr2 } = prdDoc();
    linkItems(doc, toItem(fr1, fr2), ORIGIN);
    setPrdCell(doc, { rowId: fr2, column: 'code' }, 'FR-20', ORIGIN);
    setPrdCell(doc, { rowId: fr2, column: 'title' }, '저장 해제', ORIGIN);
    expect(traceLinksFrom(selectLinks(doc), fr1)[0]?.targetItem).toBe(fr2);
    expect(anchorOf(doc, fr2)).toMatchObject({
      label: '저장 해제',
      code: 'FR-20',
    });

    deletePrdRow(doc, fr2, ORIGIN);
    const reborn = addPrdRow(doc, 'functional', ORIGIN);
    setPrdCell(doc, { rowId: reborn, column: 'code' }, 'FR-20', ORIGIN);
    const targets = traceLinksFrom(selectLinks(doc), fr1).map(
      (link) => link.targetItem,
    );
    expect(targets).toEqual([fr2]);
    expect(targets).not.toContain(reborn);
  });
});
