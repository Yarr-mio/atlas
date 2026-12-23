import {
  addApiEndpoint,
  addApiField,
  addApiResponse,
  addErdColumn,
  addErdRelation,
  addErdTable,
  checkDocument,
  deleteFixedItem,
  ensureSchemaVersion,
  type FixedDocEdit,
  fixedDocDependents,
  insertItem,
  selectApiSpec,
  selectErd,
  selectItem,
  setApiEndpointTag,
  updateApiEndpoint,
  updateErdTable,
  updateItem,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  createDocUndoManager,
  type DependentsOf,
} from '@/shared/undo/doc-undo-manager';

const REMOTE = 'remote';

/** 나와 팀원 두 문서. sync()를 부를 때만 주고받는다 */
function pair(dependentsOf?: DependentsOf) {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  const origin = {};
  const undo = createDocUndoManager(mine, origin, dependentsOf);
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

function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}

describe('팀원의 항목이 딸린 내 항목(고정 문서)', () => {
  const PLACE = { x: 0, y: 0 };
  const fixedPair = () => {
    const s = pair(fixedDocDependents);
    const table = idOf(
      addErdTable(s.mine, { name: 'posting' }, PLACE, s.origin),
    );
    s.undo.stopCapturing();
    s.sync();
    return { ...s, table };
  };

  it('팀원이 컬럼을 더한 내 테이블은 추가를 되돌려도 칸까지 그대로 남는다', () => {
    const s = fixedPair();
    const before = selectItem(s.mine, s.table)?.fields;
    addErdColumn(s.theirs, { parent: s.table, name: 'id' });
    addErdColumn(s.theirs, { parent: s.table, name: 'title' });
    s.sync();
    s.undo.undo();
    expect(selectItem(s.mine, s.table)?.fields).toEqual(before);
    const [table] = selectErd(s.mine).tables;
    expect(table?.columns.map(({ name }) => name)).toEqual(['id', 'title']);
  });

  it('내 응답에 팀원이 필드를 더했으면 응답과 엔드포인트가 모두 남는다', () => {
    const s = pair(fixedDocDependents);
    const endpoint = idOf(
      addApiEndpoint(s.mine, { method: 'get', path: '/me' }, {}, s.origin),
    );
    s.undo.stopCapturing();
    const response = idOf(
      addApiResponse(s.mine, { parent: endpoint, status: 200 }, {}, s.origin),
    );
    s.sync();
    addApiField(s.theirs, { parent: response, name: 'email' });
    s.sync();
    s.undo.undo();
    s.undo.undo();
    const [left] = selectApiSpec(s.mine).endpoints;
    expect(left?.name).toBe('GET /me');
    expect(left?.responses[0]?.fields.map(({ name }) => name)).toEqual([
      'email',
    ]);
  });

  it('팀원이 내 컬럼에 관계선을 그었으면 컬럼과 테이블이 남는다', () => {
    const s = fixedPair();
    const mine = idOf(
      addErdColumn(s.mine, { parent: s.table, name: 'id' }, {}, s.origin),
    );
    s.sync();
    const other = idOf(addErdTable(s.theirs, { name: 'saved' }, PLACE));
    const from = idOf(
      addErdColumn(s.theirs, { parent: other, name: 'posting_id' }),
    );
    addErdRelation(s.theirs, { from, to: mine });
    s.sync();
    s.undo.undo();
    s.undo.undo();
    expect(selectErd(s.mine).relations).toHaveLength(1);
  });

  it('이름을 고친 내 테이블도 두 번 되돌리기 · 다시 실행에서 팀원의 컬럼과 함께 남는다', () => {
    const s = fixedPair();
    ensureSchemaVersion(s.mine);
    updateErdTable(s.mine, s.table, { name: 'renamed' }, s.origin);
    s.sync();
    addErdColumn(s.theirs, { parent: s.table, name: 'id' });
    s.sync();
    const seen = () => {
      s.sync();
      expect(checkDocument(s.theirs, 'erd').ok).toBe(true);
      return selectErd(s.theirs).tables.map(({ name, columns }) => [
        name,
        columns.length,
      ]);
    };
    s.undo.undo();
    expect(seen()).toEqual([['posting', 1]]);
    s.undo.undo();
    expect(seen()).toEqual([['posting', 1]]);
    s.undo.redo();
    expect(seen()).toEqual([['renamed', 1]]);
    s.undo.undo();
    s.undo.undo();
    expect(seen()).toEqual([['posting', 1]]);
  });

  it('경로를 고친 내 엔드포인트도 두 번 되돌리기 · 다시 실행에서 팀원의 응답과 함께 남는다', () => {
    const s = pair(fixedDocDependents);
    ensureSchemaVersion(s.mine);
    const id = idOf(
      addApiEndpoint(s.mine, { method: 'get', path: '/me' }, {}, s.origin),
    );
    s.undo.stopCapturing();
    s.sync();
    addApiResponse(s.theirs, { parent: id, status: 200 });
    s.sync();
    updateApiEndpoint(s.mine, id, { path: '/users/me' }, s.origin);
    const seen = () => {
      s.sync();
      expect(checkDocument(s.theirs, 'api_spec').ok).toBe(true);
      return selectApiSpec(s.theirs).endpoints.map(({ name, responses }) => [
        name,
        responses.length,
      ]);
    };
    s.undo.undo();
    expect(seen()).toEqual([['GET /me', 1]]);
    s.undo.undo();
    expect(seen()).toEqual([['GET /me', 1]]);
    s.undo.redo();
    expect(seen()).toEqual([['GET /users/me', 1]]);
  });

  it('딸린 항목이 내 것뿐이거나 팀원이 지웠으면 추가를 되돌린다', () => {
    const s = fixedPair();
    const theirs = idOf(
      addErdColumn(s.theirs, { parent: s.table, name: 'id' }),
    );
    deleteFixedItem(s.theirs, theirs);
    s.sync();
    addErdColumn(s.mine, { parent: s.table, name: 'title' }, {}, s.origin);
    s.undo.undo();
    s.undo.undo();
    expect(selectErd(s.mine).tables).toEqual([]);
    s.undo.redo();
    s.undo.redo();
    expect(selectErd(s.mine).tables[0]?.columns).toHaveLength(1);
  });

  it('팀원의 항목이 딸려 있어도 그 뒤의 칸 추가 · 삭제는 되돌린다', () => {
    const s = pair(fixedDocDependents);
    const id = idOf(
      addApiEndpoint(s.mine, { method: 'get', path: '/me' }, {}, s.origin),
    );
    s.undo.stopCapturing();
    s.sync();
    addApiResponse(s.theirs, { parent: id, status: 200 });
    s.sync();
    setApiEndpointTag(s.mine, id, { tag: 'me', on: true }, s.origin);
    s.undo.stopCapturing();
    deleteFixedItem(s.mine, id, s.origin);
    s.undo.undo();
    expect(selectApiSpec(s.mine).endpoints[0]?.tags).toEqual(['me']);
    s.undo.undo();
    expect(selectApiSpec(s.mine).endpoints[0]?.tags).toEqual([]);
  });

  it('딸린 항목을 정하지 않은 편집기는 전처럼 내 추가를 되돌린다', () => {
    const s = pair();
    insertItem(s.mine, { id: 'a', fields: { title: '나' } }, s.origin);
    s.sync();
    insertItem(s.theirs, { id: 'b', fields: { parent: 'a' } });
    s.sync();
    s.undo.undo();
    expect(selectItem(s.mine, 'a')).toBeUndefined();
    expect(selectItem(s.mine, 'b')).toBeDefined();
  });
});
