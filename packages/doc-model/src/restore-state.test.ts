import { PrdTableKey } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { toDocumentJson } from './json.ts';
import { prdSectionBody, seedPrd, selectPrdSections } from './prd.ts';
import { addPrdRow, setPrdCell } from './prd-table.ts';
import { restoreState } from './restore-state.ts';
import {
  ensureSchemaVersion,
  itemsOf,
  type LinkMap,
  linksOf,
} from './structure.ts';

const LINK_ID = '0193f6b0-0000-7000-8000-0000000000aa';

function seeded(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, { product: 'Atlas', author: '민석', writtenOn: '2026-12-14' });
  return doc;
}

function firstBody(doc: Y.Doc): Y.XmlFragment {
  const [first] = selectPrdSections(doc);
  const body = first ? prdSectionBody(doc, first.id) : undefined;
  if (!body) {
    throw new Error('절이 없다');
  }
  return body;
}

function writeParagraph(doc: Y.Doc, text: string): void {
  const paragraph = new Y.XmlElement('paragraph');
  const content = new Y.XmlText();
  paragraph.insert(0, [content]);
  content.insert(0, text);
  firstBody(doc).insert(0, [paragraph]);
}

function addLink(doc: Y.Doc, target: string): void {
  const link: LinkMap = new Y.Map();
  linksOf(doc).set(LINK_ID, link);
  link.set('target', target);
}

function snapshot(doc: Y.Doc): Uint8Array {
  return Y.encodeStateAsUpdate(doc);
}

function replicaOf(doc: Y.Doc): Y.Doc {
  const replica = new Y.Doc();
  Y.applyUpdate(replica, Y.encodeStateAsUpdate(doc));
  return replica;
}

/** v1: 요구사항 두 행 · 본문 한 문단 · 링크 하나 */
function versionOne(): { doc: Y.Doc; state: Uint8Array; json: unknown } {
  const doc = seeded();
  const first = addPrdRow(doc, PrdTableKey.enum.functional);
  setPrdCell(doc, { rowId: first, column: 'title' }, '공고 저장');
  addPrdRow(doc, PrdTableKey.enum.functional);
  writeParagraph(doc, '처음 문단');
  addLink(doc, 'first');
  return { doc, state: snapshot(doc), json: toDocumentJson(doc) };
}

/** v1 뒤 변경: 칸 고침 · 행 추가 · 행 통째 지움 · 문단 고침 · 링크 바꿈 */
function changeAfter(doc: Y.Doc): void {
  const [firstRow, secondRow] = [...itemsOf(doc).keys()].filter((id) =>
    itemsOf(doc).get(id)?.has('code'),
  );
  if (!firstRow || !secondRow) {
    throw new Error('행이 없다');
  }
  setPrdCell(doc, { rowId: firstRow, column: 'title' }, '공고 보관');
  addPrdRow(doc, PrdTableKey.enum.functional);
  itemsOf(doc).delete(secondRow);
  firstBody(doc).delete(0, 1);
  writeParagraph(doc, '새 문단');
  linksOf(doc).get(LINK_ID)?.set('target', 'second');
}

describe('지난 상태로 되돌리기 (저장 L3 복원)', () => {
  it('그 뒤 변경을 모두 되돌려 지난 상태의 내용이 된다', () => {
    const { doc, state, json } = versionOne();
    changeAfter(doc);
    expect(toDocumentJson(doc)).not.toEqual(json);

    restoreState(doc, state);

    expect(toDocumentJson(doc)).toEqual(json);
  });

  it('바뀐 것이 없으면 내용이 그대로다', () => {
    const { doc, state, json } = versionOne();
    restoreState(doc, state);
    expect(toDocumentJson(doc)).toEqual(json);
  });

  it('옛 상태를 가진 다른 편집 세션이 합쳐도 복원이 풀리지 않는다', () => {
    const { doc, state, json } = versionOne();
    changeAfter(doc);
    const stale = replicaOf(doc);

    restoreState(doc, state);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(stale));
    Y.applyUpdate(stale, Y.encodeStateAsUpdate(doc));

    expect(toDocumentJson(doc)).toEqual(json);
    expect(toDocumentJson(stale)).toEqual(json);
  });

  it('되돌린 뒤 더 나중 상태로 다시 복원할 수 있다(v1.0.2 → v1.0.3)', () => {
    const { doc, state } = versionOne();
    changeAfter(doc);
    const later = snapshot(doc);
    const laterJson = toDocumentJson(doc);

    restoreState(doc, state);
    restoreState(doc, later);

    expect(toDocumentJson(doc)).toEqual(laterJson);
  });
});
