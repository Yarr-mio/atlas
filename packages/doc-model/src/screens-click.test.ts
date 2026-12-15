import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { checkDocument } from './json.ts';
import { deleteScreenNodes } from './screens-commands.ts';
import {
  screenClickAction,
  screenFrameOf,
  setScreenClickAction,
} from './screens-click.ts';
import { ORIGIN, setup, sync, undoOf } from './screens-test-fixture.ts';
import { setScreenNodeParent } from './screens-tree-commands.ts';
import { selectScreenNodes } from './screens-tree.ts';

const NONE = { action: 'none' } as const;
const BACK = { action: 'back' } as const;
const to = (target: string) => ({ action: 'navigate', target }) as const;

describe('화면 설계 클릭 동작 (CV-32)', () => {
  it('프레임 안 요소는 동작 없음 · 프레임 이동 · 뒤로 가기를 가진다', () => {
    const { doc, button, title, frameA, frameB } = setup();
    const click = (id: string) => screenClickAction(selectScreenNodes(doc), id);
    expect(click(button)).toEqual(NONE);

    expect(setScreenClickAction(doc, button, to(frameB), ORIGIN)).toBe(true);
    expect(click(button)).toEqual(to(frameB));
    expect(setScreenClickAction(doc, title, BACK, ORIGIN)).toBe(true);
    expect(click(title)).toEqual(BACK);
    expect(checkDocument(doc, 'screens').ok).toBe(true);

    expect(setScreenClickAction(doc, button, BACK, ORIGIN)).toBe(true);
    expect(
      selectScreenNodes(doc).find((n) => n.id === button),
    ).not.toHaveProperty('clickTarget');
    expect(setScreenClickAction(doc, button, NONE, ORIGIN)).toBe(true);
    expect(click(button)).toEqual(NONE);
    expect(screenFrameOf(selectScreenNodes(doc), title)?.id).toBe(frameA);
  });

  it('프레임 밖 요소 · 최상위 프레임에는 못 잇고, 이동 대상은 최상위 프레임만', () => {
    const { doc, memo, frameA, button, header } = setup();
    expect(setScreenClickAction(doc, memo, BACK)).toBe(false);
    expect(setScreenClickAction(doc, frameA, BACK)).toBe(false);
    expect(setScreenClickAction(doc, button, to(header))).toBe(false);
    expect(setScreenClickAction(doc, button, to(memo))).toBe(false);
    expect(screenFrameOf(selectScreenNodes(doc), memo)).toBeNull();
  });

  it('대상 프레임을 지우면 동작 없음으로 보이고, ⌘Z로 되살리면 이동이 돌아온다', () => {
    const { doc, button, frameB } = setup();
    const undo = undoOf(doc);
    setScreenClickAction(doc, button, to(frameB), ORIGIN);
    undo.stopCapturing();
    deleteScreenNodes(doc, [frameB], ORIGIN);
    const click = () => screenClickAction(selectScreenNodes(doc), button);
    expect(click()).toEqual(NONE);
    undo.undo();
    expect(click()).toEqual(to(frameB));
    undo.undo();
    expect(click()).toEqual(NONE);
  });

  it('요소를 프레임 밖으로 옮기면 동작 없음으로 보인다', () => {
    const { doc, button } = setup();
    setScreenClickAction(doc, button, BACK);
    setScreenNodeParent(doc, button, null);
    expect(screenClickAction(selectScreenNodes(doc), button)).toEqual(NONE);
  });

  it('두 사람이 같은 요소의 동작을 바꾸면 한쪽으로 합쳐진다', () => {
    const { doc, button, frameB } = setup();
    const other = new Y.Doc();
    sync(doc, other);
    setScreenClickAction(doc, button, BACK);
    setScreenClickAction(other, button, to(frameB));
    sync(doc, other);
    sync(other, doc);
    const mine = screenClickAction(selectScreenNodes(doc), button);
    expect(mine).toEqual(screenClickAction(selectScreenNodes(other), button));
    expect([BACK, to(frameB)]).toContainEqual(mine);
  });
});
