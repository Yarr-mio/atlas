import {
  addApiEndpoint,
  addApiResponse,
  addArchitectureArrow,
  addArchitectureNode,
  addEnvironment,
  addEnvVar,
  addErdColumn,
  addErdRelation,
  addErdTable,
  applyErdImport,
  checkDocument,
  deleteFixedItem,
  ensureSchemaVersion,
  fixedDocDependents,
  importApiSpec,
  insertItem,
  planErdImport,
  selectErd,
  selectItem,
  updateEnvironment,
  updateItem,
} from '@polaris/doc-model';
import type { FixedDevDocKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { idOf } from '@/shared/testing/created-id';
import { pair } from '@/shared/undo/testing/undo-pair';

const PLACE = { x: 0, y: 0 };
const ROUNDS = 3;
const NEW_TABLE = 'team';
/** 가져온 파일의 컬럼 */
const FILE_COLUMN = {
  name: 'id',
  dataType: 'uuid',
  pk: true,
  nullable: false,
  unique: false,
  defaultValue: null,
  comment: '',
};

/** 캔버스가 노드 크기를 잴 때처럼 origin을 단 빈 트랜잭션을 연다 */
const measure = (doc: Y.Doc, origin: object) =>
  doc.transact(() => undefined, origin);

describe('빈 트랜잭션', () => {
  const edited = () => {
    const s = pair();
    insertItem(s.mine, { id: 'a', fields: { title: '처음' } });
    updateItem(s.mine, 'a', { title: '나' }, s.origin);
    s.undo.stopCapturing();
    const title = () => selectItem(s.mine, 'a')?.fields.title;
    return { ...s, title };
  };

  it('다시 실행을 비우지 않고 빈 단계도 쌓지 않는다', () => {
    const s = edited();
    measure(s.mine, s.origin);
    expect(s.undo.undoStack).toHaveLength(1);
    s.undo.undo();
    measure(s.mine, s.origin);
    s.undo.redo();
    expect(s.title()).toBe('나');
  });

  it('되돌린 뒤 새로 고치거나 지우면 다시 실행은 빈다', () => {
    const edits: ((s: ReturnType<typeof edited>) => void)[] = [
      (s) => updateItem(s.mine, 'a', { body: '새로' }, s.origin),
      (s) =>
        s.mine.transact(
          () =>
            s.mine.getMap<Y.Map<unknown>>('items').get('a')?.delete('title'),
          s.origin,
        ),
    ];
    for (const edit of edits) {
      const s = edited();
      s.undo.undo();
      edit(s);
      expect(s.undo.canRedo()).toBe(false);
    }
  });
});

interface Case {
  kind: FixedDevDocKind;
  seed: (doc: Y.Doc) => void;
  /** 지우기가 든 한 단계 */
  write: (doc: Y.Doc, origin: object) => void;
}

const idByName = (doc: Y.Doc, name: string): string => {
  const items = doc.getMap<Y.Map<unknown>>('items');
  const found = [...items].find(([, item]) => item.get('name') === name);
  if (!found) {
    throw new Error(name);
  }
  return found[0];
};

const CASES: Case[] = [
  {
    kind: 'erd',
    seed: (doc) => {
      const user = idOf(addErdTable(doc, { name: 'user' }, PLACE));
      const id = idOf(addErdColumn(doc, { parent: user, name: 'id' }));
      idOf(addErdColumn(doc, { parent: user, name: 'email' }));
      const saved = idOf(addErdTable(doc, { name: 'saved' }, PLACE));
      const key = idOf(addErdColumn(doc, { parent: saved, name: 'user_id' }));
      idOf(addErdRelation(doc, { from: id, to: key }));
    },
    write: (doc, origin) => {
      const source = {
        tables: [NEW_TABLE, 'user'].map((name) => ({
          name,
          comment: '파일',
          columns: [FILE_COLUMN],
        })),
        relations: [],
        partial: false,
      };
      const plan = planErdImport(selectErd(doc), source);
      expect(plan.changes.map(({ kind }) => kind)).toContain('deleted');
      const team = plan.changes.find(({ name }) => name === NEW_TABLE)!.id;
      applyErdImport(doc, plan, new Map([[team, PLACE]]), origin);
    },
  },
  {
    kind: 'api_spec',
    seed: (doc) => {
      const parent = idOf(addApiEndpoint(doc, { method: 'get', path: '/me' }));
      idOf(addApiResponse(doc, { parent, status: 200 }));
    },
    write: (doc, origin) => importApiSpec(doc, { endpoint: [] }, { origin }),
  },
  {
    kind: 'architecture',
    seed: (doc) => {
      const from = idOf(addArchitectureNode(doc, { name: 'web' }, PLACE));
      const to = idOf(addArchitectureNode(doc, { name: 'api' }, PLACE));
      idOf(addArchitectureArrow(doc, { from, to }));
    },
    write: (doc, origin) =>
      doc.transact(() => {
        deleteFixedItem(doc, idByName(doc, 'api'));
        idOf(addArchitectureNode(doc, { name: 'db' }, PLACE));
      }, origin),
  },
  {
    kind: 'environment',
    seed: (doc) => {
      idOf(addEnvironment(doc, { name: 'staging' }));
      idOf(addEnvVar(doc, { name: 'PORT' }));
    },
    write: (doc, origin) =>
      doc.transact(() => {
        deleteFixedItem(doc, idByName(doc, 'PORT'));
        idOf(updateEnvironment(doc, idByName(doc, 'staging'), { name: 'qa' }));
      }, origin),
  },
];

describe('지우기가 든 단계를 ⌘Z · ⌘⇧Z로 여러 번 오가기', () => {
  it.each(CASES)('$kind: 오갈 때마다 같은 내용이다', (each) => {
    const s = pair(fixedDocDependents);
    ensureSchemaVersion(s.theirs);
    each.seed(s.theirs);
    s.sync();
    const content = () => s.mine.getMap('items').toJSON();
    const before = content();
    each.write(s.mine, s.origin);
    s.undo.stopCapturing();
    const after = content();
    expect(after).not.toEqual(before);

    for (let round = 0; round < ROUNDS; round += 1) {
      for (const [step, expected] of [
        [() => s.undo.undo(), before],
        [() => s.undo.redo(), after],
      ] as const) {
        measure(s.mine, s.origin);
        step();
        s.sync();
        expect(content()).toEqual(expected);
        expect(checkDocument(s.theirs, each.kind)).toMatchObject({ ok: true });
      }
    }
  });
});
