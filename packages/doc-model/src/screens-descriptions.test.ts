import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  addScreenDescription,
  deleteScreenDescription,
  updateScreenDescription,
} from './screens-description-commands.ts';
import {
  descriptionsOfFrame,
  descriptionsOfNode,
  hasDescriptionsWithin,
  nextPinNumber,
  pinLabel,
  selectScreenDescriptions,
} from './screens-descriptions.ts';
import { deleteScreenNodes } from './screens-commands.ts';
import { ungroupScreenNodes } from './screens-group-commands.ts';
import {
  add,
  content,
  ORIGIN,
  setup,
  sync,
  newDoc,
  undoOf,
} from './screens-test-fixture.ts';
import { selectScreenNodes } from './screens-tree.ts';
import { setScreenNodeParent } from './screens-tree-commands.ts';

const EMPTY = { title: '', body: '' };

function describeNode(doc: Y.Doc, target: string, title = ''): string {
  const id = addScreenDescription(doc, target, { title, body: '' }, ORIGIN);
  if (id === null) {
    throw new Error('디스크립션을 붙이지 못했다');
  }
  return id;
}

const numbers = (doc: Y.Doc) =>
  selectScreenDescriptions(doc).map((d) => `${d.title}:${d.number}`);

describe('디스크립션 · 번호 핀 (DS-1 · DS-2)', () => {
  it('요소에 붙이면 번호가 프레임 안에서 이어지고 다른 프레임 · 프레임 밖은 따로 1부터다', () => {
    const { doc, frameA, title, button, frameB, memo } = setup();
    const inB = add(doc, 'rectangle', frameB);
    describeNode(doc, button, 'A1');
    describeNode(doc, inB, 'B1');
    describeNode(doc, title, 'A2');
    describeNode(doc, memo, '밖1');
    describeNode(doc, button, 'A3');
    expect(numbers(doc)).toEqual(['A1:1', 'B1:1', 'A2:2', '밖1:1', 'A3:3']);
    const [first] = selectScreenDescriptions(doc);
    expect(first?.frame).toBe(frameA);
    expect(
      descriptionsOfNode(selectScreenDescriptions(doc), button).map(
        (d) => d.title,
      ),
    ).toEqual(['A1', 'A3']);
    expect(content(doc)).toBeTruthy();
  });

  it('최상위 프레임에 붙이면 번호 · 핀 없는 화면 디스크립션이고 프레임 목록 맨 위에 온다 (CV-31)', () => {
    const { doc, frameA, button } = setup();
    describeNode(doc, button, '요소');
    describeNode(doc, frameA, '화면');
    const descriptions = selectScreenDescriptions(doc);
    expect(
      descriptionsOfFrame(descriptions, frameA).map(
        (d) => `${d.title}:${d.number}`,
      ),
    ).toEqual(['화면:null', '요소:1']);
  });

  it('다음 번호를 미리 알려 주고, 최상위 프레임은 번호가 없다', () => {
    const { doc, frameA, button, title, memo } = setup();
    describeNode(doc, button);
    const nodes = selectScreenNodes(doc);
    const descriptions = selectScreenDescriptions(doc);
    expect(nextPinNumber(descriptions, nodes, title)).toBe(2);
    expect(nextPinNumber(descriptions, nodes, memo)).toBe(1);
    expect(nextPinNumber(descriptions, nodes, frameA)).toBeNull();
    expect(pinLabel(2)).toBe('02');
    expect(pinLabel(12)).toBe('12');
  });

  it('살아 있는 노드에만 붙는다', () => {
    const doc = newDoc();
    expect(
      addScreenDescription(doc, crypto.randomUUID(), EMPTY, ORIGIN),
    ).toBeNull();
  });

  it('지우면 번호를 다시 매긴다(빈 번호를 남기지 않는다)', () => {
    const { doc, button, title } = setup();
    const first = describeNode(doc, button, '하나');
    describeNode(doc, title, '둘');
    expect(deleteScreenDescription(doc, first, ORIGIN)).toBe(true);
    expect(numbers(doc)).toEqual(['둘:1']);
    expect(deleteScreenDescription(doc, first, ORIGIN)).toBe(false);
  });

  it('제목 · 내용을 넘긴 칸만 고친다 (DS-4)', () => {
    const { doc, button } = setup();
    const id = describeNode(doc, button, '저장');
    updateScreenDescription(doc, id, { body: '회원만' }, ORIGIN);
    const [view] = selectScreenDescriptions(doc);
    expect(view).toMatchObject({ title: '저장', body: '회원만' });
  });

  it('요소가 다른 프레임으로 옮겨 가면 그 프레임 번호를 따른다', () => {
    const { doc, button, frameB } = setup();
    const inB = add(doc, 'rectangle', frameB);
    describeNode(doc, inB, 'B');
    describeNode(doc, button, '옮김');
    setScreenNodeParent(doc, button, frameB, ORIGIN);
    expect(numbers(doc)).toEqual(['B:1', '옮김:2']);
  });
});

describe('노드를 지우면 디스크립션 · 핀도 함께 (DS-6 · AC-PE-06b)', () => {
  it('요소를 지우면 그 디스크립션이 사라지고 ⌘Z 한 번에 함께 돌아온다', () => {
    const { doc, button, title } = setup();
    const undo = undoOf(doc);
    describeNode(doc, button, '버튼');
    describeNode(doc, title, '제목');
    undo.stopCapturing();
    deleteScreenNodes(doc, [button], ORIGIN);
    expect(numbers(doc)).toEqual(['제목:1']);
    undo.undo();
    expect(numbers(doc)).toEqual(['버튼:1', '제목:2']);
  });

  it('프레임을 지우면 안의 모든 디스크립션(화면 디스크립션 포함)이 사라지고 ⌘Z로 돌아온다', () => {
    const { doc, frameA, title, button, memo } = setup();
    const undo = undoOf(doc);
    describeNode(doc, frameA, '화면');
    describeNode(doc, title, '제목');
    describeNode(doc, button, '버튼');
    describeNode(doc, memo, '메모');
    undo.stopCapturing();
    deleteScreenNodes(doc, [frameA], ORIGIN);
    expect(numbers(doc)).toEqual(['메모:1']);
    undo.undo();
    expect(numbers(doc)).toEqual(['화면:null', '제목:1', '버튼:2', '메모:1']);
  });

  it('지운 디스크립션 데이터는 문서에 남는다(다른 문서 연결의 "삭제된 항목"용)', () => {
    const { doc, button } = setup();
    const id = describeNode(doc, button, '버튼');
    deleteScreenNodes(doc, [button], ORIGIN);
    expect(content(doc).items[id]).toMatchObject({
      title: '버튼',
      deleted: true,
    });
  });

  it('묶음을 풀면 지워지는 그룹의 디스크립션만 사라지고 하위 요소의 것은 남는다', () => {
    const { doc, header, title } = setup();
    describeNode(doc, header, '그룹');
    describeNode(doc, title, '제목');
    ungroupScreenNodes(doc, [header], ORIGIN);
    expect(numbers(doc)).toEqual(['제목:1']);
  });

  it('다른 사람이 지운 노드에 동시에 붙인 디스크립션은 보이지 않는다', () => {
    const { doc, button } = setup();
    const other = newDoc();
    sync(doc, other);
    describeNode(other, button, '늦게');
    deleteScreenNodes(doc, [button], ORIGIN);
    sync(other, doc);
    expect(numbers(doc)).toEqual([]);
  });

  it('고른 노드나 하위에 디스크립션이 있는지 안다 (CV-21)', () => {
    const { doc, frameA, title, frameB } = setup();
    describeNode(doc, title);
    const nodes = selectScreenNodes(doc);
    const descriptions = selectScreenDescriptions(doc);
    expect(hasDescriptionsWithin(descriptions, nodes, [frameA])).toBe(true);
    expect(hasDescriptionsWithin(descriptions, nodes, [frameB])).toBe(false);
  });
});
