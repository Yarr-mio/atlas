import type { DocumentContent, FixedDevDocKind } from '@polaris/schema';
import { createHash } from 'node:crypto';
import * as Y from 'yjs';
import type { FixedDocEdit } from './fixed-doc-commands.ts';
import { projectFixedDoc } from './fixed-doc-projection.ts';
import { checkDocument } from './json.ts';
import { ensureSchemaVersion, itemsOf } from './structure.ts';

export const ORIGIN = {};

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

/** 같은 문서를 연 다른 사람 */
export function peerOf(doc: Y.Doc): Y.Doc {
  const peer = new Y.Doc();
  Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));
  return peer;
}

/** 두 사람의 변경을 서로 받는다 */
export function merge(a: Y.Doc, b: Y.Doc): void {
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a, Y.encodeStateVector(b)));
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b, Y.encodeStateVector(a)));
}

/** 성공한 명령이 만든 · 고친 항목 id */
export function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(`명령이 거부됐다: ${JSON.stringify(edit)}`);
  }
  return edit.id;
}

/** 저장 검증을 통과한 JSON */
export function contentOf(doc: Y.Doc, kind: FixedDevDocKind): DocumentContent {
  const check = checkDocument(doc, kind);
  if (!check.ok) {
    throw new Error(check.paths.join(','));
  }
  return check.content;
}

export const digest = (content: string) =>
  createHash('sha256').update(content).digest('hex');

/** 서버처럼 투영한 anchor */
export const projected = (content: DocumentContent, kind: FixedDevDocKind) =>
  projectFixedDoc(content, kind, digest);
