import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { addScreenDescription } from './screens-description-commands.ts';
import {
  connectScreenDescription,
  reconnectScreenDescription,
  setDescriptionRegion,
} from './screens-description-links.ts';
import { selectScreenDescriptions } from './screens-descriptions.ts';
import { add, content, ORIGIN, setup, undoOf } from './screens-test-fixture.ts';

function describeNode(doc: Y.Doc, target: string, title: string): string {
  const id = addScreenDescription(doc, target, { title, body: '' }, ORIGIN);
  if (id === null) {
    throw new Error('디스크립션을 붙이지 못했다');
  }
  return id;
}

const descriptionOf = (doc: Y.Doc, id: string) =>
  selectScreenDescriptions(doc).find((description) => description.id === id);

describe('요소 ↔ 디스크립션 (SP-4)', () => {
  it('`기존 설명 연결`은 화면 디스크립션을 요소에 잇고, 이미 요소에 이어진 설명은 막는다', () => {
    const { doc, frameA, button, title } = setup();
    const screen = describeNode(doc, frameA, '목록 규칙');
    const pinned = describeNode(doc, button, '저장 선택');
    expect(descriptionOf(doc, screen)!.number).toBeNull();

    expect(connectScreenDescription(doc, screen, title, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, screen)).toMatchObject({
      target: title,
      number: 1,
    });
    expect(connectScreenDescription(doc, pinned, title, ORIGIN)).toBe(false);
    expect(connectScreenDescription(doc, screen, button, ORIGIN)).toBe(false);
    expect(descriptionOf(doc, pinned)!.target).toBe(button);
  });

  it('다른 화면 · 프레임 밖 요소로는 잇거나 옮기지 않는다', () => {
    const { doc, frameA, frameB, button, memo } = setup();
    const inner = add(doc, 'rectangle', frameB, { name: '저장함 버튼' });
    const screen = describeNode(doc, frameA, '목록 규칙');
    const pinned = describeNode(doc, button, '저장 선택');
    expect(connectScreenDescription(doc, screen, inner, ORIGIN)).toBe(false);
    expect(connectScreenDescription(doc, screen, memo, ORIGIN)).toBe(false);
    expect(reconnectScreenDescription(doc, pinned, inner, ORIGIN)).toBe(false);
    expect(reconnectScreenDescription(doc, pinned, memo, ORIGIN)).toBe(false);
    expect(descriptionOf(doc, pinned)!.target).toBe(button);
  });

  it('최상위 프레임에는 잇지 않는다', () => {
    const { doc, frameA, frameB } = setup();
    const screen = describeNode(doc, frameA, '목록 규칙');
    expect(connectScreenDescription(doc, screen, frameB, ORIGIN)).toBe(false);
  });

  it('`설명 다시 연결`은 요소 설명을 다른 요소로 옮기고 ⌘Z로 돌아온다', () => {
    const { doc, frameA, button, title } = setup();
    const pinned = describeNode(doc, button, '저장 선택');
    const screen = describeNode(doc, frameA, '목록 규칙');
    const undo = undoOf(doc);
    expect(reconnectScreenDescription(doc, pinned, title, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, pinned)!.target).toBe(title);
    expect(reconnectScreenDescription(doc, pinned, title, ORIGIN)).toBe(false);
    expect(reconnectScreenDescription(doc, screen, title, ORIGIN)).toBe(false);
    expect(reconnectScreenDescription(doc, pinned, frameA, ORIGIN)).toBe(false);
    undo.undo();
    expect(descriptionOf(doc, pinned)!.target).toBe(button);
  });
});

describe('이미지 영역 (SP-5)', () => {
  it('이미지 설명에 왼쪽 · 위 · 너비 · 높이 %를 적고 지운다. 다른 요소로 옮기면 영역도 지운다', () => {
    const { doc, frameA, button } = setup();
    const photo = add(doc, 'image', frameA, { name: '공고 사진' });
    const logo = describeNode(doc, photo, '회사 로고');
    const region = { left: 10, top: 20, width: 30, height: 15 };
    expect(setDescriptionRegion(doc, logo, region, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, logo)!.region).toEqual(region);
    expect(content(doc).items[logo]).toMatchObject({
      regionLeft: 10,
      regionHeight: 15,
    });

    expect(
      setDescriptionRegion(
        doc,
        logo,
        { left: 80, top: 0, width: 30, height: 10 },
        ORIGIN,
      ),
    ).toBe(false);
    expect(setDescriptionRegion(doc, logo, null, ORIGIN)).toBe(true);
    expect(descriptionOf(doc, logo)!.region).toBeNull();

    setDescriptionRegion(doc, logo, region, ORIGIN);
    reconnectScreenDescription(doc, logo, button, ORIGIN);
    expect(descriptionOf(doc, logo)!.region).toBeNull();
  });

  it('이미지가 아닌 요소의 설명에는 영역을 두지 않는다', () => {
    const { doc, button } = setup();
    const pinned = describeNode(doc, button, '저장 선택');
    expect(
      setDescriptionRegion(
        doc,
        pinned,
        { left: 0, top: 0, width: 10, height: 10 },
        ORIGIN,
      ),
    ).toBe(false);
  });
});
