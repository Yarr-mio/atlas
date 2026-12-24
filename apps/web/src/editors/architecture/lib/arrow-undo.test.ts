import {
  addArchitectureArrow,
  addArchitectureNode,
  checkDocument,
  deleteFixedItem,
  ensureSchemaVersion,
  fixedDocDependents,
  selectArchitecture,
} from '@polaris/doc-model';
import type * as Y from 'yjs';
import { describe, expect, it } from 'vitest';
import { idOf } from '@/shared/testing/created-id';
import { pair } from '@/shared/undo/testing/undo-pair';

const AT = { x: 0, y: 0 };
const namesOf = (doc: Y.Doc) =>
  selectArchitecture(doc).nodes.map(({ name }) => name);
const arrowsOf = (doc: Y.Doc) =>
  selectArchitecture(doc).arrows.map(({ from, to }) => [from, to]);

/** 팀원의 노드 하나와 내 노드 하나 */
function nodePair() {
  const s = pair(fixedDocDependents);
  ensureSchemaVersion(s.mine);
  const web = idOf(addArchitectureNode(s.mine, { name: 'web' }, AT));
  const api = idOf(addArchitectureNode(s.mine, { name: 'api' }, AT, s.origin));
  s.undo.stopCapturing();
  s.sync();
  return { ...s, web, api };
}

describe('팀원의 화살표가 이어진 내 노드', () => {
  it('추가를 되돌려도 노드와 화살표가 남는다', () => {
    const s = nodePair();
    addArchitectureArrow(s.theirs, { from: s.web, to: s.api });
    s.sync();
    s.undo.undo();
    s.sync();
    expect(namesOf(s.theirs)).toEqual(['web', 'api']);
    expect(arrowsOf(s.theirs)).toEqual([[s.web, s.api]]);
    expect(checkDocument(s.theirs, 'architecture').ok).toBe(true);
  });

  it('지웠다가 되돌리면 화살표까지 돌아온다', () => {
    const s = nodePair();
    addArchitectureArrow(s.theirs, { from: s.web, to: s.api });
    s.sync();
    deleteFixedItem(s.mine, s.api, s.origin);
    expect(arrowsOf(s.mine)).toEqual([]);
    s.undo.undo();
    s.sync();
    expect(namesOf(s.theirs)).toEqual(['web', 'api']);
    expect(arrowsOf(s.theirs)).toEqual([[s.web, s.api]]);
  });

  it('이어진 것이 없으면 추가를 되돌린다', () => {
    const s = nodePair();
    s.undo.undo();
    expect(namesOf(s.mine)).toEqual(['web']);
  });
});
