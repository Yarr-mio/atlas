import { describe, expect, it } from 'vitest';
import {
  addArchitectureArrow,
  addArchitectureNode,
  updateArchitectureArrow,
  updateArchitectureNode,
} from './architecture-commands.ts';
import { selectArchitecture } from './architecture-view.ts';
import { setCanvasRect } from './canvas.ts';
import { deleteFixedItem } from './fixed-doc-commands.ts';
import {
  diffFixedDoc,
  fixedDocDuplicates,
  projectFixedDoc,
} from './fixed-doc-projection.ts';
import {
  contentOf,
  idOf,
  merge,
  newDoc,
  ORIGIN,
  peerOf,
  undoOf,
} from './fixed-doc-test-fixture.ts';
import { markdownTextOf } from './markdown.ts';

const AT = { x: 0, y: 0 };

function setup() {
  const doc = newDoc();
  const api = idOf(addArchitectureNode(doc, { name: 'api-server' }, AT));
  const db = idOf(
    addArchitectureNode(doc, { name: 'atlas-db', kind: 'database' }, AT),
  );
  const arrow = idOf(
    addArchitectureArrow(doc, { from: api, to: db, label: 'SQL' }),
  );
  return { doc, api, db, arrow };
}

const content = (doc: ReturnType<typeof newDoc>) =>
  contentOf(doc, 'architecture');

describe('아키텍처 개요 명령', () => {
  it('위키링크로 쓸 수 없는 이름은 거부한다', () => {
    const { doc, api } = setup();
    expect(updateArchitectureNode(doc, api, { name: 'a|b' })).toMatchObject({
      reason: 'invalid',
      fields: ['name'],
    });
  });

  it('노드를 지우면 이어진 화살표가 숨고 ⌘Z로 돌아온다', () => {
    const { doc, db } = setup();
    const undo = undoOf(doc);
    deleteFixedItem(doc, db, ORIGIN);
    expect(selectArchitecture(doc).arrows).toEqual([]);
    undo.undo();
    expect(selectArchitecture(doc).arrows).toHaveLength(1);
  });

  it('같은 이름의 노드는 만들 수 있고 겹침으로 알려 준다', () => {
    const { doc, db } = setup();
    const other = idOf(
      addArchitectureNode(doc, { name: 'atlas-db', kind: 'database' }, AT),
    );
    expect(fixedDocDuplicates(doc, 'architecture')).toEqual(
      new Set([db, other]),
    );
  });

  it('노드 이름과 설명 글을 동시에 고쳐도 둘 다 남는다', () => {
    const { doc, api } = setup();
    const peer = peerOf(doc);
    updateArchitectureNode(doc, api, { name: 'api' });
    markdownTextOf(peer).insert(0, '한 프로세스');
    merge(doc, peer);
    expect(content(doc).markdown).toBe('한 프로세스');
    expect(selectArchitecture(peer).nodes[0]?.name).toBe('api');
  });
});

describe('아키텍처 개요 투영 · 이력', () => {
  it('노드만 anchor고, 화살표는 출발 노드의 칸이다', () => {
    const { doc, api, db, arrow } = setup();
    const before = content(doc);
    const [apiBefore, dbBefore] = projectFixedDoc(before, 'architecture');
    updateArchitectureArrow(doc, arrow, { label: 'TCP' });
    setCanvasRect(doc, db, { x: 900 });
    const [apiAfter, dbAfter] = projectFixedDoc(content(doc), 'architecture');

    expect([apiAfter?.itemKey, dbAfter?.itemKey]).toEqual([api, db]);
    expect(apiAfter?.kind).toBe('arch_node');
    expect(apiAfter?.content).not.toBe(apiBefore?.content);
    expect(dbAfter?.content).toBe(dbBefore?.content);
    expect(diffFixedDoc(before, content(doc), 'architecture')).toEqual([
      {
        itemKey: api,
        kind: 'updated',
        label: 'api-server',
        code: null,
        fields: ['arrows'],
      },
    ]);
  });
});
