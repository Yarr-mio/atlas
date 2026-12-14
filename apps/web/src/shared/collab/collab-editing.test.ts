import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import {
  EDITING_IDLE_MS,
  isEditing,
  trackEditing,
} from '@/shared/collab/collab-editing';
import { othersOf } from '@/shared/collab/collab-presence';

const REMOTE_ORIGIN = Symbol('remote');

function localState(awareness: Awareness): Record<string, unknown> {
  return awareness.getLocalState() ?? {};
}

describe('trackEditing (I04 편집 중)', () => {
  let doc: Y.Doc;
  let awareness: Awareness;
  let stop: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    doc = new Y.Doc();
    awareness = new Awareness(doc);
    stop = trackEditing(awareness);
  });

  afterEach(() => {
    stop();
    awareness.destroy();
    vi.useRealTimers();
  });

  it('내 편집이면 편집 중을 싣고, 멈춘 뒤 EDITING_IDLE_MS가 지나면 내린다', () => {
    expect(isEditing(localState(awareness))).toBe(false);
    doc.getMap('m').set('a', 1);
    expect(isEditing(localState(awareness))).toBe(true);

    vi.advanceTimersByTime(EDITING_IDLE_MS - 1);
    doc.getMap('m').set('a', 2);
    vi.advanceTimersByTime(EDITING_IDLE_MS - 1);
    expect(isEditing(localState(awareness))).toBe(true);

    vi.advanceTimersByTime(1);
    expect(isEditing(localState(awareness))).toBe(false);
  });

  it('서버에서 온 변경은 세지 않는다', () => {
    const remote = new Y.Doc();
    remote.getMap('m').set('a', 1);
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(remote), REMOTE_ORIGIN);
    expect(isEditing(localState(awareness))).toBe(false);
  });

  it('해제하면 더 세지 않는다', () => {
    stop();
    doc.getMap('m').set('a', 1);
    expect(isEditing(localState(awareness))).toBe(false);
  });
});

describe('othersOf 편집 중', () => {
  const OWN_CLIENT = 1;
  const user = {
    id: crypto.randomUUID(),
    name: '지은',
    color: 'green' as const,
  };

  it('같은 사람의 연결 중 하나라도 편집 중이면 편집 중이다', () => {
    const states = new Map<number, Record<string, unknown>>([
      [2, { user, editing: true }],
      [3, { user }],
    ]);
    expect(othersOf(states, OWN_CLIENT, null)).toEqual([
      { ...user, editing: true },
    ]);
  });

  it('편집 표시가 없으면 보는 중이다', () => {
    const states = new Map<number, Record<string, unknown>>([[2, { user }]]);
    expect(othersOf(states, OWN_CLIENT, null)).toEqual([
      { ...user, editing: false },
    ]);
  });
});
