import { LinkKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { selectLinks } from './links.ts';
import { addScreenNode } from './screens-commands.ts';
import { linkItems, unlinkItems } from './link-commands.ts';
import { frameLinkTargets } from './screens-links.ts';
import {
  add,
  content,
  newDoc,
  ORIGIN,
  PHONE,
  setup,
  sync,
  undoOf,
} from './screens-test-fixture.ts';
import { selectScreenNodes, selectStoryboardFrames } from './screens-tree.ts';
import { itemsOf, linksOf } from './structure.ts';

const PRD = crypto.randomUUID();
const FR_1 = crypto.randomUUID();
const FR_2 = crypto.randomUUID();

describe('스토리보드 카드 (SB-1 · AC-PE-06b)', () => {
  it('최상위 프레임만 레이어 순서로 카드가 된다. 프레임 밖 메모 · 안쪽 프레임은 카드가 아니다', () => {
    const { doc, frameA } = setup();
    add(doc, 'frame', frameA, { name: '안쪽' });
    expect(
      selectStoryboardFrames(selectScreenNodes(doc)).map((node) => node.name),
    ).toEqual(['공고 목록', '공고 상세']);
  });
});

describe('화면 추가 창 (SB-7)', () => {
  it('화면 이름 · 크기 · 화면 ID · 경로를 한 번에 쓰고 ⌘Z 한 번에 사라진다', () => {
    const doc = newDoc();
    const undo = undoOf(doc);
    const id = addScreenNode(
      doc,
      {
        type: 'frame',
        parent: null,
        rect: PHONE,
        name: '공고 상세',
        screenId: 'AL-02',
        screenPath: '알림톡 / 공고 상세',
      },
      ORIGIN,
    );
    const [frame] = selectScreenNodes(doc);
    expect(frame).toMatchObject({
      id,
      name: '공고 상세',
      screenId: 'AL-02',
      screenPath: '알림톡 / 공고 상세',
      width: PHONE.width,
      height: PHONE.height,
    });
    content(doc);
    undo.undo();
    expect(selectScreenNodes(doc)).toEqual([]);
  });

  it('비워 둔 화면 ID · 경로는 쓰지 않는다', () => {
    const doc = newDoc();
    addScreenNode(
      doc,
      {
        type: 'frame',
        parent: null,
        rect: PHONE,
        screenId: '',
        screenPath: '',
      },
      ORIGIN,
    );
    expect(selectScreenNodes(doc)[0]).toMatchObject({
      screenId: '',
      screenPath: '',
    });
  });
});

describe('화면 기능 연결 (SB-6)', () => {
  const pair = (source: string, targetItem = FR_1) => ({
    source,
    targetDocument: PRD,
    targetItem,
  });

  it('화면에 단 연결과 요소를 거친 연결을 나눠 본다. 같은 쌍은 두 번 달리지 않는다', () => {
    const { doc, frameA, button, frameB } = setup();
    expect(linkItems(doc, pair(frameA), ORIGIN)).toBe(true);
    expect(linkItems(doc, pair(frameA), ORIGIN)).toBe(false);
    linkItems(doc, pair(button, FR_2), ORIGIN);
    linkItems(doc, pair(button), ORIGIN);
    const links = selectLinks(doc);
    expect(links).toHaveLength(3);
    expect(links.every((link) => link.kind === LinkKind.enum.trace)).toBe(true);

    const nodes = selectScreenNodes(doc);
    const targets = frameLinkTargets(links, nodes, frameA, PRD);
    expect([...targets.direct]).toEqual([FR_1]);
    expect([...targets.viaElements]).toEqual([FR_2]);
    const other = frameLinkTargets(links, nodes, frameB, PRD);
    expect(other.direct.size + other.viaElements.size).toBe(0);
    content(doc);
  });

  it('두 사람이 동시에 같은 쌍을 달아도 하나로 보이고, 풀면 그 쌍을 모두 지운다. ⌘Z로 함께 돌아온다', () => {
    const { doc: mine, frameA } = setup();
    const theirs = newDoc();
    sync(mine, theirs);
    linkItems(mine, pair(frameA), ORIGIN);
    linkItems(theirs, pair(frameA), ORIGIN);
    sync(mine, theirs);
    sync(theirs, mine);
    expect(selectLinks(mine)).toHaveLength(2);
    const nodes = selectScreenNodes(mine);
    expect([
      ...frameLinkTargets(selectLinks(mine), nodes, frameA, PRD).direct,
    ]).toEqual([FR_1]);

    const undo = new Y.UndoManager([itemsOf(mine), linksOf(mine)], {
      trackedOrigins: new Set([ORIGIN]),
    });
    expect(unlinkItems(mine, pair(frameA), ORIGIN)).toBe(2);
    expect(selectLinks(mine)).toEqual([]);
    sync(mine, theirs);
    expect(selectLinks(theirs)).toEqual([]);
    undo.undo();
    expect(selectLinks(mine)).toHaveLength(2);
    content(mine);
  });
});
