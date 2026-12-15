import { ScreenNodeType } from '@polaris/schema';
import * as Y from 'yjs';
import { checkDocument } from './json.ts';
import { addScreenNode, type ScreenRect } from './screens-commands.ts';
import { selectScreenNodes } from './screens-tree.ts';
import { ensureSchemaVersion, itemsOf } from './structure.ts';

export const ORIGIN = {};
export const PHONE = { x: 0, y: 0, width: 390, height: 844 };
export const BOX = { x: 20, y: 40, width: 120, height: 48 };

export function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

export function undoOf(doc: Y.Doc): Y.UndoManager {
  return new Y.UndoManager(itemsOf(doc), {
    trackedOrigins: new Set([ORIGIN]),
  });
}

export function sync(from: Y.Doc, to: Y.Doc): void {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));
}

export function add(
  doc: Y.Doc,
  type: ScreenNodeType,
  parent: string | null,
  extra: { rect?: ScreenRect; name?: string } = {},
): string {
  const id = addScreenNode(
    doc,
    { type, parent, rect: extra.rect ?? BOX, ...extra },
    ORIGIN,
  );
  if (id === null) {
    throw new Error(`${type} 노드를 만들지 못했다`);
  }
  return id;
}

/** 프레임 A > (헤더 그룹 > 텍스트) · 버튼, 프레임 B, 프레임 밖 메모 */
export function setup() {
  const doc = newDoc();
  const frameA = add(doc, 'frame', null, { rect: PHONE, name: '공고 목록' });
  const header = add(doc, 'group', frameA, { rect: { ...BOX, x: 0, y: 0 } });
  const title = add(doc, 'text', header, { rect: { ...BOX, x: 8, y: 8 } });
  const button = add(doc, 'rectangle', frameA, { name: '상세 보기 버튼' });
  const frameB = add(doc, 'frame', null, {
    rect: { ...PHONE, x: 500 },
    name: '공고 상세',
  });
  const memo = add(doc, 'rectangle', null, { rect: { ...BOX, x: 0, y: 900 } });
  return { doc, frameA, header, title, button, frameB, memo };
}

export const names = (doc: Y.Doc) =>
  selectScreenNodes(doc).map((node) => `${node.depth}:${node.type}`);

export function content(doc: Y.Doc) {
  const check = checkDocument(doc, 'screens');
  if (!check.ok) {
    throw new Error(check.paths.join(','));
  }
  return check.content;
}
