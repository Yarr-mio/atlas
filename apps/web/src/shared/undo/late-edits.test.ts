import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  addPolicyTable,
  checkDocument,
  deleteItem,
  ensureSchemaVersion,
  type FixedDocEdit,
  insertItem,
  selectErd,
  selectItem,
  selectPolicyTable,
  setCanvasRect,
  setPolicyCell,
  updateErdTable,
  updateItem,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createDocUndoManager } from '@/shared/undo/doc-undo-manager';

const REMOTE = 'remote';
/** 같은 칸을 함께 쓰면 clientID가 큰 쪽 값이 남는다 */
const THEIR_CLIENT = 1;
const MY_CLIENT = 2;

function idOf(edit: FixedDocEdit): string {
  if (!edit.ok) {
    throw new Error(edit.reason);
  }
  return edit.id;
}

/** 함께 고친 두 변경 가운데 서버에 먼저 닿은 쪽 */
const First = { Theirs: 'theirs', Mine: 'mine' } as const;
type First = (typeof First)[keyof typeof First];

/**
 * 같은 내용에서 시작한 나와 팀원. sync()를 부르기 전에는 서로의 변경을 모른다. 함께 고치면 내 값이 남는다.
 * 내 변경이 서버에 먼저 닿으면 밀려난 팀원 값은 내용이 비워진 채 내게 온다
 */
function twoPeople<T>(seed: (doc: Y.Doc) => T) {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  ensureSchemaVersion(theirs);
  const seeded = seed(theirs);
  mine.clientID = MY_CLIENT;
  const origin = {};
  const undo = createDocUndoManager(mine, origin);
  const sync = (first: First = First.Mine) => {
    if (first === First.Theirs) {
      Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs), REMOTE);
    }
    Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine), REMOTE);
    Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs), REMOTE);
  };
  sync();
  theirs.clientID = THEIR_CLIENT;
  return { mine, theirs, origin, undo, sync, seeded };
}

describe('서로의 변경을 받기 전에 함께 고친 뒤의 ⌘Z', () => {
  const PLACE = { x: 0, y: 0 };
  const erd = () =>
    twoPeople((doc) => {
      const table = idOf(addErdTable(doc, { name: 'posting' }, PLACE));
      const [id, title, body] = ['id', 'title', 'body'].map((name) =>
        idOf(addErdColumn(doc, { parent: table, name })),
      ) as [string, string, string];
      const relation = idOf(addErdRelation(doc, { from: title, to: id }));
      return { table, id, title, body, relation };
    });

  it.each<{
    name: string;
    mine: (s: ReturnType<typeof erd>) => void;
    theirs: (s: ReturnType<typeof erd>) => void;
    read: (s: ReturnType<typeof erd>) => unknown;
    kept: (s: ReturnType<typeof erd>) => unknown;
  }>([
    {
      name: '끌기',
      mine: (s) =>
        setCanvasRect(s.mine, s.seeded.table, { x: 10, y: 10 }, s.origin),
      theirs: (s) => setCanvasRect(s.theirs, s.seeded.table, { x: 50, y: 60 }),
      read: (s) => {
        const item = s.mine.getMap<Y.Map<unknown>>('items').get(s.seeded.table);
        return [item?.get('x'), item?.get('y')];
      },
      kept: () => [50, 60],
    },
    {
      name: '이름',
      mine: (s) =>
        updateErdTable(s.mine, s.seeded.table, { name: 'mine' }, s.origin),
      theirs: (s) =>
        updateErdTable(s.theirs, s.seeded.table, { name: 'theirs' }),
      read: (s) => selectErd(s.mine).tables.map((table) => table.name),
      kept: () => ['theirs'],
    },
    {
      name: '관계선 끝',
      mine: (s) =>
        updateItem(
          s.mine,
          s.seeded.relation,
          { from: s.seeded.id, to: s.seeded.title },
          s.origin,
        ),
      theirs: (s) =>
        updateItem(s.theirs, s.seeded.relation, {
          from: s.seeded.body,
          to: s.seeded.title,
        }),
      read: (s) => {
        const fields = selectItem(s.mine, s.seeded.relation)?.fields;
        return [fields?.from, fields?.to];
      },
      kept: (s) => [s.seeded.body, s.seeded.title],
    },
  ])(
    '$name: 칸이 비지 않고 팀원 값이 남는다. 팀원 값이 비워진 채 왔으면 내가 고치기 전 값이다',
    (edit) => {
      for (const first of [First.Theirs, First.Mine]) {
        const s = erd();
        const before = edit.read(s);
        edit.mine(s);
        const after = edit.read(s);
        edit.theirs(s);
        s.sync(first);
        expect(edit.read(s)).toEqual(after);
        s.undo.undo();
        expect(edit.read(s)).toEqual(
          first === First.Theirs ? edit.kept(s) : before,
        );
        expect(checkDocument(s.mine, 'erd').ok).toBe(true);
        s.undo.redo();
        expect(edit.read(s)).toEqual(after);
        s.undo.undo();
        s.sync();
        expect(checkDocument(s.theirs, 'erd').ok).toBe(true);
      }
    },
  );

  const notes = () =>
    twoPeople((doc) => {
      insertItem(doc, { id: 'a', fields: { title: '처음' } });
      return 'a';
    });

  it('되돌린 뒤에 도착한 팀원 변경과 합쳐져도, 다시 실행 · 되돌리기에서 칸이 비지 않는다', () => {
    const s = notes();
    updateItem(s.mine, s.seeded, { title: '나' }, s.origin);
    s.undo.undo();
    updateItem(s.theirs, s.seeded, { title: '팀원' });
    s.sync();
    s.undo.redo();
    expect(selectItem(s.mine, s.seeded)?.fields.title).toBeDefined();
    s.undo.undo();
    expect(selectItem(s.mine, s.seeded)?.fields.title).toBeDefined();
  });

  it('둘이 함께 지운 항목은 내 ⌘Z로 되살아나지 않는다', () => {
    for (const first of [First.Theirs, First.Mine]) {
      const s = notes();
      deleteItem(s.mine, s.seeded, s.origin);
      deleteItem(s.theirs, s.seeded);
      s.sync(first);
      s.undo.undo();
      expect(selectItem(s.mine, s.seeded)).toBeUndefined();
    }
  });
});

describe('통째로 덮은 정책 셀의 ⌘Z', () => {
  const cellPair = () => {
    const s = twoPeople((doc) => {
      const { tableId, rowId } = addPolicyTable(doc, {
        title: '회원',
        at: { x: 0, y: 0 },
      });
      const column = selectPolicyTable(doc, tableId)!.columns[0]!;
      return { tableId, ref: { rowId: rowId!, columnId: column.id } };
    });
    const { tableId, ref } = s.seeded;
    const text = () =>
      selectPolicyTable(s.mine, tableId)!.rows[0]!.cells[ref.columnId] ?? '';
    const write = (value: string) => {
      setPolicyCell(s.mine, ref, value, s.origin);
      s.undo.stopCapturing();
      s.sync();
    };
    const theyWrite = (value: string) => {
      setPolicyCell(s.theirs, ref, value);
      s.sync();
    };
    /** 지금 셀 본문 끝에 문단을 이어 쓴다 */
    const theyAppend = (value: string, first?: First) => {
      const row = s.theirs.getMap<Y.Map<unknown>>('items').get(ref.rowId);
      const body = [...(row?.values() ?? [])].find(
        (cell) => cell instanceof Y.XmlFragment,
      );
      const paragraph = new Y.XmlElement('paragraph');
      paragraph.insert(0, [new Y.XmlText(value)]);
      body?.push([paragraph]);
      s.sync(first);
    };
    return { ...s, text, write, theyWrite, theyAppend };
  };

  it('덮은 뒤 팀원이 이어 쓴 셀은 ⌘Z가 옛 글로 바꾸지 않는다', () => {
    const s = cellPair();
    s.theyWrite('팀원 처음');
    s.write('내 CSV');
    s.theyAppend('팀원 이어 씀');
    s.undo.undo();
    expect(s.text()).toBe('내 CSV\n팀원 이어 씀');
  });

  it('내가 비운 셀에 팀원이 쓰고 내가 또 비웠으면, 여러 번 되돌려도 팀원 글에서 멈춘다', () => {
    const s = cellPair();
    s.write('내 글');
    s.write('');
    s.theyWrite('팀원 글');
    s.write('');
    s.undo.undo();
    expect(s.text()).toBe('팀원 글');
    s.undo.undo();
    expect(s.text()).toBe('팀원 글');
  });

  it('내가 덮은 옛 본문에 팀원이 늦게 쓴 글도 ⌘Z로 돌아온다', () => {
    const s = cellPair();
    s.theyWrite('처음');
    setPolicyCell(s.mine, s.seeded.ref, '내 CSV', s.origin);
    s.theyAppend('늦게 온 글', First.Theirs);
    expect(s.text()).toBe('내 CSV');
    s.undo.undo();
    expect(s.text()).toBe('처음\n늦게 온 글');
  });

  it('팀원 글이 없으면 전처럼 옛 글로 돌아가고 다시 실행된다', () => {
    const s = cellPair();
    s.theyWrite('팀원 처음');
    s.write('내 CSV');
    s.undo.undo();
    expect(s.text()).toBe('팀원 처음');
    s.undo.redo();
    expect(s.text()).toBe('내 CSV');
  });
});
