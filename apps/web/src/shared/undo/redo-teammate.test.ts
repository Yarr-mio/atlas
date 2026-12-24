import {
  addApiEndpoint,
  addApiResponse,
  addArchitectureArrow,
  addArchitectureNode,
  addEnvVar,
  addErdColumn,
  addErdRelation,
  addErdTable,
  addFlow,
  addFlowStep,
  addPolicyRow,
  addPolicyTable,
  addScreenNode,
  checkDocument,
  deleteFixedItem,
  deleteFlow,
  deleteItem,
  deletePolicyColumns,
  deletePolicyTable,
  deleteScreenNodes,
  ensureSchemaVersion,
  fixedDocDependents,
  insertItem,
  selectItem,
  selectItems,
  selectPolicyTable,
  setFlowLabel,
  setPolicyCell,
  updateErdTable,
  updateItem,
  updateScreenNode,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { idOf } from '@/shared/testing/created-id';
import { pair } from '@/shared/undo/testing/undo-pair';

const PLACE = { x: 0, y: 0 };
const ROUNDS = 3;

interface Case {
  name: string;
  kind: Parameters<typeof checkDocument>[1];
  /** 문서를 채우고 뒤 단계가 쓸 id들을 돌려준다 */
  seed: (doc: Y.Doc) => Record<string, string>;
  /** 내가 한 번에 지운 것 */
  remove: (doc: Y.Doc, ids: Record<string, string>, origin: object) => void;
  /** 되살린 뒤 팀원이 고친 것 */
  edit: (doc: Y.Doc, ids: Record<string, string>) => void;
  /** ⌘⇧Z 뒤에도 남는 항목. 나머지는 다시 지워진다 */
  kept: readonly string[];
}

const erd = (doc: Y.Doc) => {
  const table = idOf(addErdTable(doc, { name: 'posting' }, PLACE));
  const id = idOf(addErdColumn(doc, { parent: table, name: 'id' }));
  const other = idOf(addErdTable(doc, { name: 'other' }, PLACE));
  const key = idOf(addErdColumn(doc, { parent: other, name: 'posting_id' }));
  const relation = idOf(addErdRelation(doc, { from: id, to: key }));
  return { table, id, other, key, relation };
};
const removeErd: Case['remove'] = (doc, ids, origin) =>
  doc.transact(
    () => Object.values(ids).forEach((id) => deleteItem(doc, id)),
    origin,
  );

const CASES: Case[] = [
  {
    name: 'ERD: 팀원이 이름을 고친 테이블만 남는다',
    kind: 'erd',
    seed: erd,
    remove: removeErd,
    edit: (doc, { table }) =>
      void updateErdTable(doc, table!, { name: 'theirs' }),
    kept: ['table'],
  },
  {
    name: 'ERD: 팀원이 컬럼을 더한 테이블이 남는다',
    kind: 'erd',
    seed: erd,
    remove: removeErd,
    edit: (doc, { table }) =>
      void idOf(addErdColumn(doc, { parent: table!, name: 'theirs' })),
    kept: ['table'],
  },
  {
    name: 'ERD: 팀원이 고친 관계선은 두 끝의 컬럼 · 테이블과 함께 남는다',
    kind: 'erd',
    seed: erd,
    remove: removeErd,
    edit: (doc, { relation }) =>
      void updateItem(doc, relation!, { cardinality: 'one_to_one' }),
    kept: ['table', 'id', 'other', 'key', 'relation'],
  },
  {
    name: 'API 명세: 팀원이 응답을 더한 엔드포인트가 남는다',
    kind: 'api_spec',
    seed: (doc) => ({
      mine: idOf(addApiEndpoint(doc, { method: 'get', path: '/a' })),
      rest: idOf(addApiEndpoint(doc, { method: 'get', path: '/b' })),
    }),
    remove: removeErd,
    edit: (doc, { mine }) =>
      void idOf(addApiResponse(doc, { parent: mine!, status: 200 })),
    kept: ['mine'],
  },
  {
    name: '아키텍처: 팀원이 이은 노드 둘이 남는다',
    kind: 'architecture',
    seed: (doc) => ({
      web: idOf(addArchitectureNode(doc, { name: 'web' }, PLACE)),
      api: idOf(addArchitectureNode(doc, { name: 'api' }, PLACE)),
      db: idOf(addArchitectureNode(doc, { name: 'db' }, PLACE)),
    }),
    remove: removeErd,
    edit: (doc, { web, api }) =>
      void idOf(addArchitectureArrow(doc, { from: web!, to: api! })),
    kept: ['web', 'api'],
  },
  {
    name: '환경: 팀원이 고친 변수만 남는다',
    kind: 'environment',
    seed: (doc) => ({
      port: idOf(addEnvVar(doc, { name: 'PORT' })),
      host: idOf(addEnvVar(doc, { name: 'HOST' })),
    }),
    remove: removeErd,
    edit: (doc, { port }) =>
      void updateItem(doc, port!, { description: '포트' }),
    kept: ['port'],
  },
  {
    name: '정책: 팀원이 셀을 고친 행 · 그 열 · 표가 남는다',
    kind: 'policy',
    seed: (doc) => {
      const { tableId, rowId } = addPolicyTable(doc, {
        title: '회원',
        at: PLACE,
      });
      const [first, second] = selectPolicyTable(doc, tableId)!.columns;
      return {
        table: tableId,
        row: rowId!,
        column: first!.id,
        blank: second!.id,
        other: addPolicyRow(doc, tableId)!,
      };
    },
    remove: (doc, { table }, origin) =>
      void deletePolicyTable(doc, table!, origin),
    edit: (doc, { row, column }) =>
      void setPolicyCell(doc, { rowId: row!, columnId: column! }, '팀원'),
    kept: ['table', 'row', 'column'],
  },
  {
    name: '정책: 팀원이 셀을 고친 열이 남는다',
    kind: 'policy',
    seed: (doc) => {
      const { tableId, rowId } = addPolicyTable(doc, {
        title: '회원',
        at: PLACE,
      });
      const columns = selectPolicyTable(doc, tableId)!.columns;
      return {
        row: rowId!,
        column: columns[1]!.id,
        blank: columns[2]!.id,
        table: tableId,
      };
    },
    remove: (doc, { table, column, blank }, origin) =>
      void deletePolicyColumns(doc, table!, [column!, blank!], origin),
    edit: (doc, { row, column }) =>
      void setPolicyCell(doc, { rowId: row!, columnId: column! }, '팀원'),
    kept: ['row', 'column', 'table'],
  },
  {
    name: '사용자 흐름: 팀원이 고친 단계와 그 흐름이 남는다',
    kind: 'flow',
    seed: (doc) => {
      const flow = addFlow(doc);
      const step = (x: number) =>
        addFlowStep(doc, {
          flowId: flow,
          stepType: 'screen',
          at: { x, y: 0 },
        })!;
      return { flow, a: step(0), b: step(300) };
    },
    remove: (doc, { flow }, origin) => void deleteFlow(doc, flow!, origin),
    edit: (doc, { a }) => void setFlowLabel(doc, a!, '팀원'),
    kept: ['flow', 'a'],
  },
  {
    name: '화면 설계: 팀원이 고친 노드와 담은 프레임이 남는다',
    kind: 'screens',
    seed: (doc) => {
      const rect = { ...PLACE, width: 100, height: 80 };
      const frame = addScreenNode(doc, { type: 'frame', parent: null, rect })!;
      const add = (name: string) =>
        addScreenNode(doc, { type: 'rectangle', parent: frame, rect, name })!;
      return { frame, a: add('a'), b: add('b') };
    },
    remove: (doc, { frame }, origin) =>
      void deleteScreenNodes(doc, [frame!], origin),
    edit: (doc, { a }) => void updateScreenNode(doc, a!, { name: '팀원' }),
    kept: ['frame', 'a'],
  },
];

describe('되살린 뒤 팀원이 고친 항목은 ⌘⇧Z로 다시 지우지 않는다', () => {
  it.each(CASES)('$name', ({ kind, seed, remove, edit, kept }) => {
    const s = pair(fixedDocDependents);
    ensureSchemaVersion(s.theirs);
    const ids = seed(s.theirs);
    s.sync();
    const alive = () =>
      Object.keys(ids).filter((name) => selectItem(s.mine, ids[name]!));
    const all = alive();
    const before = selectItems(s.mine).map(({ id }) => id);
    const theirs = () =>
      selectItems(s.mine).filter(({ id }) => !before.includes(id));

    remove(s.mine, ids, s.origin);
    s.undo.stopCapturing();
    s.sync();
    s.undo.undo();
    s.sync();
    expect(alive()).toEqual(all);
    edit(s.theirs, ids);
    s.sync();
    const added = theirs();
    const edited = selectItems(s.mine).filter(({ id }) =>
      kept.some((name) => ids[name] === id),
    );
    for (let round = 0; round < ROUNDS; round += 1) {
      s.undo.redo();
      s.sync();
      expect(alive().toSorted()).toEqual(kept.toSorted());
      expect(selectItems(s.mine)).toEqual(expect.arrayContaining(edited));
      expect(theirs()).toEqual(added);
      expect(checkDocument(s.theirs, kind)).toMatchObject({ ok: true });
      s.undo.undo();
      s.sync();
      expect(alive()).toEqual(all);
      expect(theirs()).toEqual(added);
    }
  });

  it('팀원이 다른 항목을 고쳤거나 되돌리기 전에 고쳤으면 전처럼 다시 지운다', () => {
    const s = pair();
    insertItem(s.theirs, { id: 'a', fields: { title: '처음' } });
    insertItem(s.theirs, { id: 'b', fields: { title: '처음' } });
    updateItem(s.theirs, 'a', { title: '팀원이 먼저 고침' });
    s.sync();
    deleteItem(s.mine, 'a', s.origin);
    s.undo.undo();
    s.sync();
    updateItem(s.theirs, 'b', { title: '팀원' });
    s.sync();
    s.undo.redo();
    expect(selectItems(s.mine).map(({ id }) => id)).toEqual(['b']);
  });

  it('팀원이 되살린 것의 안쪽을 지우기만 했으면 전처럼 다시 지운다', () => {
    const s = pair(fixedDocDependents);
    ensureSchemaVersion(s.theirs);
    const ids = erd(s.theirs);
    s.sync();
    removeErd(s.mine, ids, s.origin);
    s.undo.undo();
    s.sync();
    deleteFixedItem(s.theirs, ids.relation);
    s.sync();
    s.undo.redo();
    expect(selectItems(s.mine)).toEqual([]);
  });
});
