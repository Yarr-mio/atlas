import { ScreenClip, ScreenNodeType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { setScreenClickAction } from './screens-click.ts';
import {
  copyScreenNodes,
  duplicateScreenNodes,
  pasteScreenClip,
} from './screens-clip-commands.ts';
import { setStartScreen, updateScreenNode } from './screens-commands.ts';
import {
  groupScreenNodes,
  ungroupScreenNodes,
} from './screens-group-commands.ts';
import {
  add,
  content,
  newDoc,
  ORIGIN,
  setup,
  undoOf,
} from './screens-test-fixture.ts';
import { setScreenSiblingOrder } from './screens-tree-commands.ts';
import {
  screenAbsolutePosition,
  selectScreenNodes,
  topScreenNodes,
} from './screens-tree.ts';

const NO_OFFSET = { x: 0, y: 0 };
const FRAME_B_NAME = '공고 상세';

const childrenOf = (doc: ReturnType<typeof newDoc>, parent: string | null) =>
  selectScreenNodes(doc)
    .filter((node) => node.parent === parent)
    .map((node) => node.id);

describe('화면 설계 복사 · 붙여넣기 · 복제', () => {
  it('하위째 복사해 다른 문서에 붙여도 그룹 · 하위 레이어 · 디자인이 그대로다', () => {
    const { doc, frameA } = setup();
    const [header] = childrenOf(doc, frameA);
    updateScreenNode(doc, header!, { name: '헤더', fill: '#ff0000' });
    setStartScreen(doc, frameA);
    const clip = copyScreenNodes(selectScreenNodes(doc), [frameA, header!]);
    expect(ScreenClip.parse(JSON.parse(JSON.stringify(clip)))).toEqual(clip);
    expect(clip?.nodes.map((node) => node.type)).toEqual([
      'frame',
      'group',
      'text',
      'rectangle',
    ]);

    const other = newDoc();
    const undo = undoOf(other);
    const [copy] = pasteScreenClip(
      other,
      clip!,
      { parent: null, offset: { x: 10, y: 20 } },
      ORIGIN,
    );
    const pasted = selectScreenNodes(other);
    expect(pasted.map((n) => `${n.depth}:${n.type}:${n.name}`)).toEqual([
      '0:frame:공고 목록',
      '1:group:헤더',
      '2:text:',
      '1:rectangle:상세 보기 버튼',
    ]);
    expect(pasted[0]).toMatchObject({ id: copy, x: 10, y: 20, start: false });
    expect(pasted[1]?.design).toEqual({ fill: '#ff0000' });
    expect(
      pasted.every((n) => !selectScreenNodes(doc).some((o) => o.id === n.id)),
    ).toBe(true);
    expect(content(other)).toBeDefined();
    undo.undo();
    expect(selectScreenNodes(other)).toEqual([]);
  });

  it('클립 자리는 캔버스 기준이라 다른 부모에 붙여도 캔버스 위 자리를 지킨다', () => {
    const { doc, frameB, title } = setup();
    const clip = copyScreenNodes(selectScreenNodes(doc), [title]);
    const [copy] = pasteScreenClip(doc, clip!, {
      parent: frameB,
      offset: NO_OFFSET,
    });
    const nodes = selectScreenNodes(doc);
    expect(screenAbsolutePosition(nodes, copy!)).toEqual(
      screenAbsolutePosition(nodes, title),
    );
    expect(nodes.find((n) => n.id === copy)?.parent).toBe(frameB);
  });

  it('클릭 동작은 대상이 클립 안이면 새 노드로 잇고, 붙인 문서에 없는 화면이면 버린다', () => {
    const { doc, frameA, frameB, button } = setup();
    setScreenClickAction(doc, button, { action: 'navigate', target: frameB });
    const clip = copyScreenNodes(selectScreenNodes(doc), [frameA]);
    const other = newDoc();
    pasteScreenClip(other, clip!, { parent: null, offset: NO_OFFSET });
    expect(
      selectScreenNodes(other).find(
        (n) => n.type === ScreenNodeType.enum.rectangle,
      )?.clickAction,
    ).toBeUndefined();

    const both = copyScreenNodes(selectScreenNodes(doc), [frameA, frameB]);
    const third = newDoc();
    pasteScreenClip(third, both!, { parent: null, offset: NO_OFFSET });
    const nodes = selectScreenNodes(third);
    const newB = nodes.find((n) => n.name === FRAME_B_NAME);
    expect(
      nodes.find((n) => n.type === ScreenNodeType.enum.rectangle),
    ).toMatchObject({
      clickAction: 'navigate',
      clickTarget: newB?.id,
    });
  });

  it('복제는 하위째 원본 바로 앞에 offset만큼 옮겨 만들고 ⌘Z 한 번에 사라진다', () => {
    const { doc, frameA, header, button } = setup();
    const undo = undoOf(doc);
    const [copy] = duplicateScreenNodes(
      doc,
      [header, button],
      { x: 16, y: 16 },
      ORIGIN,
    );
    expect(childrenOf(doc, frameA)).toEqual([
      header,
      copy,
      button,
      expect.any(String),
    ]);
    const nodes = selectScreenNodes(doc);
    expect(nodes.find((n) => n.id === copy)).toMatchObject({ x: 16, y: 16 });
    expect(nodes.filter((n) => n.parent === copy)).toHaveLength(1);
    undo.undo();
    expect(childrenOf(doc, frameA)).toEqual([header, button]);
  });
});

describe('화면 설계 묶기 · 풀기 · 겹침 순서', () => {
  it('⌘G는 감싸는 그룹을 맨 앞 노드 앞에 만들고, 자리 · 순서를 지킨다. ⌘Z 한 번', () => {
    const doc = newDoc();
    const frame = add(doc, 'frame', null, {
      rect: { x: 100, y: 100, width: 400, height: 400 },
    });
    const a = add(doc, 'rectangle', frame, {
      rect: { x: 10, y: 20, width: 50, height: 50 },
    });
    const b = add(doc, 'rectangle', frame, {
      rect: { x: 200, y: 300, width: 40, height: 10 },
    });
    const c = add(doc, 'rectangle', frame);
    const undo = undoOf(doc);
    const group = groupScreenNodes(doc, [b, a], 'group', ORIGIN);
    const nodes = selectScreenNodes(doc);
    expect(childrenOf(doc, frame)).toEqual([group, c]);
    expect(childrenOf(doc, group)).toEqual([a, b]);
    expect(nodes.find((n) => n.id === group)).toMatchObject({
      type: 'group',
      name: '',
      x: 10,
      y: 20,
      width: 230,
      height: 290,
    });
    expect(screenAbsolutePosition(nodes, b)).toEqual({ x: 300, y: 400 });
    undo.undo();
    expect(childrenOf(doc, frame)).toEqual([a, b, c]);
  });

  it('⌘⌥G 프레임으로 묶기, 부모가 다르면 묶지 않는다', () => {
    const { doc, memo, frameB, button } = setup();
    const wrapper = groupScreenNodes(doc, [memo, frameB], 'frame');
    expect(selectScreenNodes(doc).find((n) => n.id === wrapper)).toMatchObject({
      type: 'frame',
      parent: null,
      name: '화면 3',
    });
    expect(groupScreenNodes(doc, [button, memo], 'group')).toBeNull();
  });

  it('⌘⌥G 프레임 안에서 묶은 프레임은 "프레임 N"이고, 최상위 화면 번호는 그대로', () => {
    const { doc, frameA, header, button } = setup();
    const inner = groupScreenNodes(doc, [header, button], 'frame');
    const named = (id: string | null) =>
      selectScreenNodes(doc).find((n) => n.id === id)?.name;
    expect(named(inner)).toBe('프레임 1');
    expect(selectScreenNodes(doc).find((n) => n.id === inner)?.parent).toBe(
      frameA,
    );
    expect(named(add(doc, 'frame', null))).toBe('화면 3');
  });

  it('묶을 때 다시 계산한 자리 · 크기는 소수 둘째 자리로', () => {
    const doc = newDoc();
    const frame = add(doc, 'frame', null, {
      rect: { x: 0.1, y: 0.2, width: 400, height: 400 },
    });
    const a = add(doc, 'rectangle', frame, {
      rect: {
        x: 10.123456,
        y: 20.987654,
        width: 58.50003610099467,
        height: 72.00000734257,
      },
    });
    const group = groupScreenNodes(doc, [a], 'group');
    const nodes = selectScreenNodes(doc);
    const child = nodes.find((n) => n.id === a);
    expect([child?.x, child?.y]).toEqual([0, 0]);
    expect(nodes.find((n) => n.id === group)).toMatchObject({
      x: 10.12,
      y: 20.99,
      width: 58.5,
      height: 72,
    });
  });

  it('⌘⇧G는 자식을 그 자리 순서대로 꺼내고 묶음을 지운다', () => {
    const { doc, frameA, header, title, button } = setup();
    const undo = undoOf(doc);
    expect(ungroupScreenNodes(doc, [header, button], ORIGIN)).toEqual([title]);
    expect(childrenOf(doc, frameA)).toEqual([title, button]);
    expect(screenAbsolutePosition(selectScreenNodes(doc), title)).toEqual({
      x: 8,
      y: 8,
    });
    undo.undo();
    expect(childrenOf(doc, frameA)).toEqual([header, button]);
  });

  it('형제 순서를 한 번에 바꾸고 제자리 노드는 쓰지 않는다', () => {
    const doc = newDoc();
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((name) =>
      add(doc, 'rectangle', null, { name }),
    );
    setScreenSiblingOrder(doc, null, [b!, d!, a!, c!]);
    expect(childrenOf(doc, null)).toEqual([b, d, a, c]);
    setScreenSiblingOrder(doc, null, [c!, a!]);
    expect(childrenOf(doc, null)).toEqual([c, a, b, d]);
  });

  it('맨 위 노드만 고른다', () => {
    const { doc, frameA, title, memo } = setup();
    expect(
      topScreenNodes(selectScreenNodes(doc), [title, memo, frameA]).map(
        (n) => n.id,
      ),
    ).toEqual([frameA, memo]);
  });
});
