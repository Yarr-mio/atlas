import { CANVAS_POINTER_FIELD, CURSOR_CHAT_FIELD } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { POINTER_SEND_INTERVAL_MS } from '@/editors/canvas/pointers/lib/pointer-config';
import { PointerSender } from '@/editors/canvas/pointers/lib/pointer-sender';
import { isEditing, trackEditing } from '@/shared/collab/collab-editing';

const PAGE = 'document';

describe('PointerSender (CM-9)', () => {
  let doc: Y.Doc;
  let awareness: Awareness;
  let sender: PointerSender;
  const sent = vi.fn();
  const pointer = (): unknown =>
    awareness.getLocalState()?.[CANVAS_POINTER_FIELD];

  beforeEach(() => {
    vi.useFakeTimers();
    doc = new Y.Doc();
    awareness = new Awareness(doc);
    sender = new PointerSender(awareness, PAGE);
    sent.mockClear();
    awareness.on('update', sent);
  });

  afterEach(() => {
    awareness.destroy();
    vi.useRealTimers();
  });

  it('첫 자리는 바로, 간격 안의 움직임은 마지막 자리 하나로 묶어 보낸다', () => {
    sender.move({ x: 0, y: 0 });
    expect(pointer()).toEqual({ page: PAGE, x: 0, y: 0 });
    sender.move({ x: 1, y: 1 });
    sender.move({ x: 2, y: 2 });
    vi.advanceTimersByTime(POINTER_SEND_INTERVAL_MS - 1);
    expect(sent).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    expect(sent).toHaveBeenCalledTimes(2);
    expect(pointer()).toEqual({ page: PAGE, x: 2, y: 2 });

    vi.advanceTimersByTime(POINTER_SEND_INTERVAL_MS);
    sender.move({ x: 2, y: 2 });
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it('벗어나면 기다리지 않고 내리고, 기다리던 자리는 보내지 않는다', () => {
    sender.move({ x: 0, y: 0 });
    sender.move({ x: 5, y: 5 });
    sender.leave();
    expect(pointer()).toBeNull();
    vi.advanceTimersByTime(POINTER_SEND_INTERVAL_MS);
    expect(pointer()).toBeNull();

    sender.leave();
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it('포인터 · 커서챗은 문서를 바꾸지 않고 "편집 중"으로 세지 않는다', () => {
    const stop = trackEditing(awareness);
    const updated = vi.fn();
    doc.on('update', updated);
    sender.move({ x: 3, y: 4 });
    awareness.setLocalStateField(CURSOR_CHAT_FIELD, {
      id: crypto.randomUUID(),
      text: '여기요',
    });
    expect(updated).not.toHaveBeenCalled();
    expect(isEditing(awareness.getLocalState() ?? {})).toBe(false);
    stop();
  });
});
