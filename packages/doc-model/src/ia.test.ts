import { IaLinkDirection, IaNodeKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { addIaLink, deleteIaLink, updateIaLink } from './ia-link-commands.ts';
import { selectIaLinks, selectIaSummary } from './ia-links.ts';
import {
  addIaNode,
  canSetIaParent,
  deleteIaNode,
  IaOrderStep,
  moveIaNodeOrder,
  seedIa,
  setIaParent,
  updateIaNode,
} from './ia-node-commands.ts';
import { IaKey } from './ia-structure.ts';
import { selectIaNodes } from './ia-tree.ts';
import { checkDocument } from './json.ts';
import { projectDocument } from './projection.ts';
import { ensureSchemaVersion, itemsOf } from './structure.ts';

const ORIGIN = {};

function newDoc(): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
}

function undoOf(doc: Y.Doc): Y.UndoManager {
  return new Y.UndoManager(itemsOf(doc), {
    trackedOrigins: new Set([ORIGIN]),
  });
}

/** 서비스 > (홈, 마이) , 홈 > (공지, 이벤트) */
function setup() {
  const doc = newDoc();
  seedIa(doc, '알림톡');
  const root = selectIaNodes(doc)[0]!.id;
  const home = addIaNode(doc, { parent: root, title: '홈' })!;
  const my = addIaNode(doc, { parent: root, title: '마이' })!;
  const notice = addIaNode(doc, { parent: home, title: '공지' })!;
  const event = addIaNode(doc, { parent: home, title: '이벤트' })!;
  return { doc, root, home, my, notice, event };
}

const titles = (doc: Y.Doc) =>
  selectIaNodes(doc).map((node) => `${node.depth}:${node.title}`);

describe('IA 노드 문서 모델', () => {
  it('빈 IA는 프로젝트 이름의 최상위 항목 하나로 한 번만 채운다(IA-1 · AC-PE-01)', () => {
    const doc = newDoc();
    expect(seedIa(doc, '알림톡')).toBe(true);
    expect(seedIa(doc, '알림톡')).toBe(false);
    expect(selectIaNodes(doc)).toEqual([
      expect.objectContaining({
        title: '알림톡',
        kind: IaNodeKind.enum.service,
        parent: null,
        depth: 0,
      }),
    ]);
    deleteIaNode(doc, selectIaNodes(doc)[0]!.id);
    expect(seedIa(doc, '알림톡')).toBe(false);
  });

  it('하위 항목은 상위 맨 뒤에 붙고 구분은 한 단계 아래로 시작한다', () => {
    const { doc, home } = setup();
    expect(titles(doc)).toEqual([
      '0:알림톡',
      '1:홈',
      '2:공지',
      '2:이벤트',
      '1:마이',
    ]);
    const kinds = Object.fromEntries(
      selectIaNodes(doc).map((node) => [node.title, node.kind]),
    );
    expect(kinds).toEqual({
      알림톡: 'service',
      홈: 'main_menu',
      마이: 'main_menu',
      공지: 'sub_group',
      이벤트: 'sub_group',
    });
    expect(addIaNode(doc, { parent: crypto.randomUUID() })).toBeNull();
    expect(updateIaNode(doc, home, { title: '메인', kind: 'external' })).toBe(
      true,
    );
    expect(selectIaNodes(doc)[1]).toMatchObject({
      title: '메인',
      kind: 'external',
    });
  });

  it('상위를 바꾸면 새 상위 맨 뒤로 가고, 자기 자신 · 하위로는 못 바꾼다(IA-6)', () => {
    const { doc, root, home, my, notice } = setup();
    expect(canSetIaParent(doc, home, home)).toBe(false);
    expect(canSetIaParent(doc, home, notice)).toBe(false);
    expect(setIaParent(doc, home, notice)).toBe(false);
    expect(setIaParent(doc, root, home)).toBe(false);
    expect(canSetIaParent(doc, notice, null)).toBe(true);

    expect(setIaParent(doc, notice, my)).toBe(true);
    expect(titles(doc)).toEqual([
      '0:알림톡',
      '1:홈',
      '2:이벤트',
      '1:마이',
      '2:공지',
    ]);
    expect(checkDocument(doc, 'ia').ok).toBe(true);
  });

  it('동시 편집으로 생긴 고리는 끊어서 그린다', () => {
    const { doc, home, notice } = setup();
    itemsOf(doc).get(home)!.set(IaKey.Parent, notice);
    const nodes = selectIaNodes(doc);
    expect(nodes).toHaveLength(5);
    expect(new Set(nodes.map((node) => node.id)).size).toBe(5);
  });

  it('순서 앞으로 · 뒤로는 형제 사이에서만 한 칸씩 옮긴다(IA-6 · AC-PE-05)', () => {
    const { doc, home, my, notice, event } = setup();
    expect(moveIaNodeOrder(doc, home, IaOrderStep.Earlier)).toBe(false);
    expect(moveIaNodeOrder(doc, my, IaOrderStep.Later)).toBe(false);
    expect(moveIaNodeOrder(doc, my, IaOrderStep.Earlier, ORIGIN)).toBe(true);
    expect(titles(doc)).toEqual([
      '0:알림톡',
      '1:마이',
      '1:홈',
      '2:공지',
      '2:이벤트',
    ]);
    expect(moveIaNodeOrder(doc, notice, IaOrderStep.Later)).toBe(true);
    expect(moveIaNodeOrder(doc, event, IaOrderStep.Later)).toBe(true);
    expect(titles(doc).slice(3)).toEqual(['2:공지', '2:이벤트']);
  });

  it('항목을 지우면 하위는 한 단계 위로 지운 자리에 서고, 걸린 이동 연결도 지운다. ⌘Z로 함께 돌아온다(IA-7)', () => {
    const { doc, home, my, notice } = setup();
    const link = addIaLink(doc, { from: home, to: my })!;
    const other = addIaLink(doc, { from: notice, to: my })!;
    const undo = undoOf(doc);

    expect(deleteIaNode(doc, home, ORIGIN)).toBe(true);
    expect(titles(doc)).toEqual(['0:알림톡', '1:공지', '1:이벤트', '1:마이']);
    expect(selectIaLinks(doc).map((l) => l.id)).toEqual([other]);
    expect(itemsOf(doc).get(link)!.get('deleted')).toBe(true);

    undo.undo();
    expect(titles(doc)).toEqual([
      '0:알림톡',
      '1:홈',
      '2:공지',
      '2:이벤트',
      '1:마이',
    ]);
    expect(selectIaLinks(doc).map((l) => l.id)).toEqual([link, other]);
  });
});

describe('IA 이동 연결 문서 모델', () => {
  it('출발 · 도착 · 이름 · 방향으로 만들고 고치고 지운다(IA-8 · IA-9)', () => {
    const { doc, home, my, notice } = setup();
    expect(addIaLink(doc, { from: home, to: home })).toBeNull();
    const id = addIaLink(doc, { from: home, to: my })!;
    expect(selectIaLinks(doc)).toEqual([
      { id, from: home, to: my, title: '', direction: 'one_way' },
    ]);
    expect(
      updateIaLink(doc, id, {
        title: '저장',
        direction: IaLinkDirection.enum.two_way,
        to: notice,
      }),
    ).toBe(true);
    expect(updateIaLink(doc, id, { from: notice })).toBe(false);
    expect(selectIaLinks(doc)[0]).toEqual({
      id,
      from: home,
      to: notice,
      title: '저장',
      direction: 'two_way',
    });
    expect(selectIaSummary(doc)).toEqual({ nodeCount: 5, linkCount: 1 });
    expect(checkDocument(doc, 'ia').ok).toBe(true);

    expect(deleteIaLink(doc, id)).toBe(true);
    expect(deleteIaLink(doc, id)).toBe(false);
    expect(selectIaSummary(doc).linkCount).toBe(0);
  });
});

describe('IA 투영', () => {
  it('노드만 anchor로 투영하고 이동 연결 · 부모 관계는 투영하지 않는다', () => {
    const { doc, home, my } = setup();
    addIaLink(doc, { from: home, to: my, title: '저장' });
    const check = checkDocument(doc, 'ia');
    if (!check.ok) {
      throw new Error(check.paths.join());
    }
    const projection = projectDocument(check.content, 'ia');
    expect(projection.links).toEqual([]);
    expect(projection.anchors.map((a) => [a.kind, a.label, a.code])).toEqual(
      expect.arrayContaining([
        ['ia_node', '알림톡', null],
        ['ia_node', '홈', null],
      ]),
    );
    expect(projection.anchors).toHaveLength(5);

    const before = projection.anchors.find((a) => a.itemKey === home)!.content;
    setIaParent(doc, home, null);
    const moved = checkDocument(doc, 'ia');
    if (!moved.ok) {
      throw new Error(moved.paths.join());
    }
    const after = projectDocument(moved.content, 'ia').anchors.find(
      (a) => a.itemKey === home,
    )!.content;
    expect(after).toBe(before);
  });
});
