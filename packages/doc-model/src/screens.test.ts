import { ScreenNodeType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { checkDocument } from './json.ts';
import {
  addScreenNode,
  deleteScreenNodes,
  setScreenNodeRect,
  setStartScreen,
  updateScreenNode,
} from './screens-commands.ts';
import {
  add,
  BOX,
  names,
  newDoc,
  ORIGIN,
  PHONE,
  setup,
  sync,
  undoOf,
} from './screens-test-fixture.ts';
import {
  canSetScreenParent,
  moveScreenNode,
  setScreenNodeOrder,
  setScreenNodeParent,
} from './screens-tree-commands.ts';
import {
  screenAbsolutePosition,
  selectScreenNodes,
  selectStoryboardFrames,
} from './screens-tree.ts';

describe('화면 설계 레이어 트리', () => {
  it('열 가지 종류를 만들고, 종류별 칸이 저장 검증을 통과한다', () => {
    const doc = newDoc();
    const frame = add(doc, 'frame', null, { rect: PHONE });
    for (const type of ScreenNodeType.options) {
      add(doc, type, frame);
    }
    const nodes = selectScreenNodes(doc);
    expect(nodes.map((node) => node.type)).toEqual([
      'frame',
      ...ScreenNodeType.options,
    ]);
    expect(nodes[0]).toMatchObject({ name: '프레임 1', start: false });
    expect(
      nodes.find((n) => n.type === ScreenNodeType.enum.line)?.points,
    ).toEqual([
      { x: 0, y: 0 },
      { x: BOX.width, y: BOX.height },
    ]);
    expect(nodes.find((n) => n.type === ScreenNodeType.enum.text)?.text).toBe(
      '',
    );
    expect(
      nodes.find((n) => n.type === ScreenNodeType.enum.rectangle)?.name,
    ).toBe('');
    expect(checkDocument(doc, 'screens').ok).toBe(true);
  });

  it('프레임 · 그룹이 아닌 노드 · 지운 노드 아래에는 만들지 않는다', () => {
    const { doc, button, frameB } = setup();
    expect(
      addScreenNode(doc, { type: 'text', parent: button, rect: BOX }),
    ).toBeNull();
    deleteScreenNodes(doc, [frameB]);
    expect(
      addScreenNode(doc, { type: 'text', parent: frameB, rect: BOX }),
    ).toBeNull();
    expect(() =>
      addScreenNode(doc, {
        type: 'rectangle',
        parent: null,
        rect: { ...BOX, width: -1 },
      }),
    ).toThrow();
  });

  it('레이어 순서: 부모 다음 자식, 형제는 뒤 → 앞. 새 노드는 형제 맨 앞, 새 프레임은 최상위 맨 앞', () => {
    const { doc, frameA, frameB } = setup();
    expect(names(doc)).toEqual([
      '0:frame',
      '1:group',
      '2:text',
      '1:rectangle',
      '0:frame',
      '0:rectangle',
    ]);
    const frameC = add(doc, 'frame', null, { rect: PHONE });
    const roots = selectScreenNodes(doc).filter((n) => n.parent === null);
    expect(roots.map((n) => n.id).at(-1)).toBe(frameC);
    expect(
      selectStoryboardFrames(selectScreenNodes(doc)).map((n) => n.id),
    ).toEqual([frameA, frameB, frameC]);
  });

  it('스토리보드 카드는 최상위 프레임만: 프레임 밖 요소 · 프레임 안 프레임은 카드가 아니다', () => {
    const { doc, frameA, frameB } = setup();
    const inner = add(doc, 'frame', frameA, { name: '안쪽 프레임' });
    const cards = selectStoryboardFrames(selectScreenNodes(doc));
    expect(cards.map((n) => n.id)).toEqual([frameA, frameB]);
    expect(cards.map((n) => n.id)).not.toContain(inner);
  });

  it('지우면 하위까지 함께 지우고 ⌘Z 한 번에 함께 돌아온다', () => {
    const { doc, frameA, frameB, memo } = setup();
    const undo = undoOf(doc);
    expect(deleteScreenNodes(doc, [frameA], ORIGIN)).toBe(4);
    expect(selectScreenNodes(doc).map((n) => n.id)).toEqual([frameB, memo]);
    undo.undo();
    expect(names(doc)).toHaveLength(6);
    expect(
      deleteScreenNodes(doc, ['00000000-0000-4000-8000-000000000000']),
    ).toBe(0);
  });

  it('부모 바꾸기: 자기 자신 · 하위 · 프레임 · 그룹이 아닌 곳으로는 못 가고, 캔버스 위 자리는 그대로다', () => {
    const { doc, frameA, header, title, button, frameB, memo } = setup();
    expect(canSetScreenParent(doc, frameA, frameA)).toBe(false);
    expect(canSetScreenParent(doc, frameA, title)).toBe(false);
    expect(canSetScreenParent(doc, frameA, header)).toBe(false);
    expect(canSetScreenParent(doc, memo, button)).toBe(false);
    expect(setScreenNodeParent(doc, header, header)).toBe(false);

    const before = screenAbsolutePosition(selectScreenNodes(doc), title);
    expect(setScreenNodeParent(doc, title, frameB)).toBe(true);
    const nodes = selectScreenNodes(doc);
    expect(nodes.find((n) => n.id === title)).toMatchObject({
      parent: frameB,
      depth: 1,
    });
    expect(screenAbsolutePosition(nodes, title)).toEqual(before);

    expect(setScreenNodeParent(doc, frameA, null)).toBe(true);
    expect(setScreenNodeParent(doc, memo, frameA)).toBe(true);
    const moved = selectScreenNodes(doc).find((n) => n.id === memo);
    expect(moved).toMatchObject({ parent: frameA, x: 0, y: 900 });
    expect(moved?.index).toBe((moved?.siblingCount ?? 0) - 1);
  });

  it('순서 바꾸기: 형제 사이 자리(0 = 맨 뒤)로 옮긴다', () => {
    const { doc, frameA, header, button } = setup();
    const extra = add(doc, 'ellipse', frameA);
    const order = () =>
      selectScreenNodes(doc)
        .filter((n) => n.parent === frameA)
        .map((n) => n.id);
    expect(order()).toEqual([header, button, extra]);
    expect(setScreenNodeOrder(doc, extra, 0)).toBe(true);
    expect(order()).toEqual([extra, header, button]);
    expect(setScreenNodeOrder(doc, extra, 99)).toBe(true);
    expect(order()).toEqual([header, button, extra]);
    setScreenNodeOrder(doc, header, 1);
    expect(order()).toEqual([button, header, extra]);
  });

  it('옮기기: 부모와 형제 사이 자리를 한 번에 바꾸고(⌘Z 한 번), 캔버스 위 자리는 그대로다. 못 가는 부모면 바꾸지 않는다', () => {
    const { doc, frameA, header, title, button, frameB, memo } = setup();
    const undo = undoOf(doc);
    const childrenOf = (parent: string | null) =>
      selectScreenNodes(doc)
        .filter((n) => n.parent === parent)
        .map((n) => n.id);
    const before = screenAbsolutePosition(selectScreenNodes(doc), memo);

    expect(
      moveScreenNode(doc, memo, { parent: frameA, index: 1 }, ORIGIN),
    ).toBe(true);
    expect(childrenOf(frameA)).toEqual([header, memo, button]);
    expect(screenAbsolutePosition(selectScreenNodes(doc), memo)).toEqual(
      before,
    );
    undo.undo();
    expect(childrenOf(frameA)).toEqual([header, button]);
    expect(childrenOf(null)).toEqual([frameA, frameB, memo]);

    expect(moveScreenNode(doc, frameA, { parent: title, index: 0 })).toBe(
      false,
    );
    expect(moveScreenNode(doc, frameB, { parent: null, index: 0 })).toBe(true);
    expect(childrenOf(null)).toEqual([frameB, frameA, memo]);
  });

  it('위치 · 크기 · 속성을 칸 단위로 바꾸고 종류에 없는 칸 · 맞지 않는 값은 막는다', () => {
    const { doc, frameA, title, button } = setup();
    expect(setScreenNodeRect(doc, button, { x: 4, width: 200 })).toBe(true);
    expect(() => setScreenNodeRect(doc, button, { height: -2 })).toThrow();
    updateScreenNode(doc, button, { fill: '#1F5C4A', cornerRadius: 8 });
    updateScreenNode(doc, title, { text: '공고 목록', fontSize: 18 });
    updateScreenNode(doc, frameA, { screenId: 'SCR-010', screenPath: '/jobs' });
    expect(() => updateScreenNode(doc, button, { text: 'x' })).toThrow();
    expect(() => updateScreenNode(doc, button, { screenId: 'x' })).toThrow();
    expect(() => updateScreenNode(doc, button, { fill: 'red' })).toThrow();
    updateScreenNode(doc, button, { cornerRadius: null });
    const byId = new Map(selectScreenNodes(doc).map((n) => [n.id, n]));
    expect(byId.get(button)).toMatchObject({
      x: 4,
      width: 200,
      design: { fill: '#1F5C4A' },
    });
    expect(byId.get(title)).toMatchObject({
      text: '공고 목록',
      design: { fontSize: 18 },
    });
    expect(byId.get(frameA)).toMatchObject({
      screenId: 'SCR-010',
      screenPath: '/jobs',
    });
    expect(checkDocument(doc, 'screens').ok).toBe(true);
  });

  it('시작 화면은 문서에 하나다. 동시에 둘을 정해도 레이어 순서 첫 프레임만 시작이다', () => {
    const { doc, frameA, frameB } = setup();
    setStartScreen(doc, frameA);
    setStartScreen(doc, frameB);
    const starts = () =>
      selectScreenNodes(doc)
        .filter((n) => n.start)
        .map((n) => n.id);
    expect(starts()).toEqual([frameB]);

    const other = new Y.Doc();
    sync(doc, other);
    setStartScreen(doc, frameA);
    setStartScreen(other, frameB);
    sync(doc, other);
    sync(other, doc);
    expect(starts()).toHaveLength(1);
    expect(setStartScreen(doc, null)).toBe(true);
    expect(starts()).toEqual([]);
  });

  it('두 문서가 동시에 고쳐도 합쳐지고, 지운 프레임에 동시에 넣은 요소는 최상위로 보인다', () => {
    const { doc, frameA, button } = setup();
    const other = new Y.Doc();
    sync(doc, other);
    deleteScreenNodes(doc, [frameA]);
    const late = add(other, 'text', frameA);
    updateScreenNode(other, button, { name: '저장 버튼' });
    sync(doc, other);
    sync(other, doc);
    const view = selectScreenNodes(doc).find((n) => n.id === late);
    expect(view).toMatchObject({ parent: null, depth: 0 });
    expect(selectScreenNodes(doc).some((n) => n.id === button)).toBe(false);
  });
});
