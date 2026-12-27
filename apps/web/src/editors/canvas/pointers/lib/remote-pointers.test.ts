import {
  CANVAS_POINTER_FIELD,
  CURSOR_CHAT_FIELD,
  CURSOR_CHAT_MAX_LENGTH,
} from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
} from 'y-protocols/awareness';
import * as Y from 'yjs';
import { CURSOR_CHAT_VISIBLE_MS } from '@/editors/canvas/pointers/lib/pointer-config';
import {
  remotePointersOf,
  RemotePointerStore,
} from '@/editors/canvas/pointers/lib/remote-pointers';

const PAGE = 'document';
const OWN_CLIENT = 1;
const PEER_CLIENT = 2;
const REMOTE = 'remote';
const FIFTEEN_SECONDS = 15_000;

const me = { id: crypto.randomUUID(), name: '나', color: 'green' };
const teammate = { id: crypto.randomUUID(), name: '지은', color: 'violet' };
const pointer = { page: PAGE, x: 10, y: 20 };
const chatOf = (text: string) => ({ id: crypto.randomUUID(), text });

/** 팀원 상태 하나를 받았을 때 그릴 포인터 */
function received(state: Record<string, unknown>) {
  return remotePointersOf(
    new Map([
      [OWN_CLIENT, { user: me, [CANVAS_POINTER_FIELD]: pointer }],
      [PEER_CLIENT, state],
    ]),
    OWN_CLIENT,
    PAGE,
  );
}

describe('remotePointersOf 받은 값 검증 (CM-9 · CM-10)', () => {
  it('같은 페이지 팀원의 자리 · 사람 · 한마디를 읽고 내 포인터는 뺀다', () => {
    const chat = chatOf('<b>여기요</b>');
    expect(
      received({
        user: teammate,
        [CANVAS_POINTER_FIELD]: pointer,
        [CURSOR_CHAT_FIELD]: chat,
      }),
    ).toEqual([{ clientId: PEER_CLIENT, user: teammate, x: 10, y: 20, chat }]);
  });

  it('다른 페이지 · 모양이 다른 자리 · 사람 정보 없는 연결(AG-9) · 내 다른 탭은 빠진다', () => {
    for (const state of [
      { user: teammate, [CANVAS_POINTER_FIELD]: { ...pointer, page: '다른' } },
      { user: teammate, [CANVAS_POINTER_FIELD]: { ...pointer, x: 'left' } },
      { user: teammate, [CANVAS_POINTER_FIELD]: null },
      { user: teammate },
      { [CANVAS_POINTER_FIELD]: pointer },
      { user: me, [CANVAS_POINTER_FIELD]: pointer },
    ]) {
      expect(received(state)).toEqual([]);
    }
  });

  it('모양이 다르거나 너무 긴 한마디는 무시하고 포인터만 남긴다', () => {
    for (const chat of [
      '여기요',
      { text: '여기요' },
      chatOf(''),
      chatOf('가'.repeat(CURSOR_CHAT_MAX_LENGTH + 1)),
    ]) {
      expect(
        received({
          user: teammate,
          [CANVAS_POINTER_FIELD]: pointer,
          [CURSOR_CHAT_FIELD]: chat,
        }),
      ).toMatchObject([{ clientId: PEER_CLIENT, chat: null }]);
    }
  });
});

describe('RemotePointerStore', () => {
  let mine: Awareness;
  let theirs: Awareness;
  let store: RemotePointerStore;
  let stop: () => void;
  const listener = vi.fn();
  const receive = () =>
    applyAwarenessUpdate(
      mine,
      encodeAwarenessUpdate(theirs, [theirs.clientID]),
      REMOTE,
    );
  const say = (text: string) => {
    theirs.setLocalStateField(CURSOR_CHAT_FIELD, chatOf(text));
    receive();
  };
  const shownChat = () => store.getSnapshot()[0]?.chat?.text;

  beforeEach(() => {
    vi.useFakeTimers();
    mine = new Awareness(new Y.Doc());
    theirs = new Awareness(new Y.Doc());
    theirs.setLocalState({ user: teammate, [CANVAS_POINTER_FIELD]: pointer });
    store = new RemotePointerStore(mine, PAGE);
    stop = store.subscribe(listener);
    receive();
    listener.mockClear();
  });

  afterEach(() => {
    stop();
    mine.destroy();
    theirs.destroy();
    vi.useRealTimers();
  });

  it('보낸 쪽이 내리지 않아도 받은 지 15초면 한마디가 사라지고 포인터는 남는다', () => {
    expect(CURSOR_CHAT_VISIBLE_MS).toBe(FIFTEEN_SECONDS);
    say('여기요');
    expect(shownChat()).toBe('여기요');
    vi.advanceTimersByTime(FIFTEEN_SECONDS - 1);
    theirs.setLocalStateField(CANVAS_POINTER_FIELD, { ...pointer, x: 11 });
    receive();
    expect(shownChat()).toBe('여기요');

    vi.advanceTimersByTime(1);
    expect(store.getSnapshot()).toMatchObject([{ x: 11, chat: null }]);
  });

  it('새 말은 앞 말을 바꾸고 15초를 다시 센다. 같은 글이어도 새 말이다', () => {
    say('여기요');
    vi.advanceTimersByTime(FIFTEEN_SECONDS - 1);
    say('여기요');
    vi.advanceTimersByTime(FIFTEEN_SECONDS - 1);
    expect(shownChat()).toBe('여기요');
    say('저기요');
    expect(shownChat()).toBe('저기요');
  });

  it('내 움직임 · 글 커서처럼 포인터와 상관없는 변화는 알리지 않는다', () => {
    mine.setLocalStateField(CANVAS_POINTER_FIELD, pointer);
    theirs.setLocalStateField('cursor', { anchor: 1, head: 1 });
    receive();
    expect(listener).not.toHaveBeenCalled();
  });

  it('팀원이 나가면 사라진다', () => {
    theirs.setLocalState(null);
    receive();
    expect(store.getSnapshot()).toEqual([]);
  });
});
