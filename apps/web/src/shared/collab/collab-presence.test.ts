import { CANVAS_POINTER_FIELD, type PresenceUser } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import {
  applyAwarenessUpdate,
  Awareness,
  encodeAwarenessUpdate,
} from 'y-protocols/awareness';
import * as Y from 'yjs';
import { CollabPresenceStore } from '@/shared/collab/collab-presence';

const REMOTE = 'remote';

const person = (name: string): PresenceUser => ({
  id: crypto.randomUUID(),
  name,
  color: 'green',
});

function sync(from: Awareness, to: Awareness): void {
  applyAwarenessUpdate(
    to,
    encodeAwarenessUpdate(from, [from.clientID]),
    REMOTE,
  );
}

describe('CollabPresenceStore', () => {
  it('포인터가 움직여도 접속자가 그대로면 알리지 않고, 접속자가 바뀌면 알린다', () => {
    const mine = new Awareness(new Y.Doc());
    const theirs = new Awareness(new Y.Doc());
    const store = new CollabPresenceStore();
    store.attach(mine);
    store.setSelf(person('나'));
    const teammate = person('지은');
    theirs.setLocalStateField('user', teammate);
    sync(theirs, mine);
    expect(store.getSnapshot().self?.name).toBe('나');
    expect(store.getSnapshot().others).toEqual([
      { ...teammate, editing: false },
    ]);

    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.getSnapshot();
    mine.setLocalStateField(CANVAS_POINTER_FIELD, { page: 'p', x: 1, y: 1 });
    theirs.setLocalStateField(CANVAS_POINTER_FIELD, { page: 'p', x: 2, y: 2 });
    sync(theirs, mine);
    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(before);

    theirs.setLocalStateField('editing', true);
    sync(theirs, mine);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().others[0]?.editing).toBe(true);
    mine.destroy();
    theirs.destroy();
  });
});
