import {
  CANVAS_POINTER_FIELD,
  CanvasPointer,
  CURSOR_CHAT_FIELD,
  CursorChat,
  type PresenceUser,
} from '@polaris/schema';
import type { Awareness } from 'y-protocols/awareness';
import { CURSOR_CHAT_VISIBLE_MS } from '@/editors/canvas/pointers/lib/pointer-config';
import { presenceUserOf } from '@/shared/collab';

/** 화면에 그릴 팀원 포인터 하나(연결마다 하나) */
export interface RemotePointer {
  readonly clientId: number;
  readonly user: PresenceUser;
  /** 캔버스 좌표 */
  readonly x: number;
  readonly y: number;
  /** 포인터 옆 한마디. 없거나 시간이 지났으면 null */
  readonly chat: CursorChat | null;
}

type AwarenessStates = Map<number, Record<string, unknown>>;

/**
 * 같은 페이지를 보는 팀원의 포인터. 받은 값은 스키마로 검증하고 모양이 다르면 없는 것으로 본다.
 * 내 다른 탭과 사람 정보가 없는 연결(에이전트, AG-9)은 빠진다
 */
export function remotePointersOf(
  states: AwarenessStates,
  ownClientId: number,
  page: string,
): RemotePointer[] {
  const self = presenceUserOf(states.get(ownClientId) ?? {});
  const pointers: RemotePointer[] = [];
  for (const [clientId, state] of states) {
    const user = presenceUserOf(state);
    const pointer = CanvasPointer.safeParse(state[CANVAS_POINTER_FIELD]);
    if (
      clientId === ownClientId ||
      !user ||
      user.id === self?.id ||
      !pointer.success ||
      pointer.data.page !== page
    ) {
      continue;
    }
    const { x, y } = pointer.data;
    const chat = CursorChat.safeParse(state[CURSOR_CHAT_FIELD]);
    pointers.push({
      clientId,
      user,
      x,
      y,
      chat: chat.success ? chat.data : null,
    });
  }
  return pointers;
}

function samePointer(a: RemotePointer, b: RemotePointer | undefined): boolean {
  return (
    a.clientId === b?.clientId &&
    a.x === b.x &&
    a.y === b.y &&
    a.chat?.id === b.chat?.id &&
    a.user.name === b.user.name &&
    a.user.color === b.user.color
  );
}

const samePointers = (
  a: readonly RemotePointer[],
  b: readonly RemotePointer[],
): boolean =>
  a.length === b.length && a.every((it, at) => samePointer(it, b[at]));

/** 처음 받은 한마디와 그것을 내릴 때 */
interface HeardChat {
  readonly id: string;
  readonly until: number;
}

const NONE: readonly RemotePointer[] = [];

/**
 * 팀원 포인터를 외부 스토어(useSyncExternalStore)로 읽는다. 내 움직임 · 글 커서처럼 포인터와 상관없는
 * awareness 변화는 알리지 않는다. 한마디는 보낸 쪽이 내리지 못해도(탭이 멈춤) 받은 지 15초면 내린다
 */
export class RemotePointerStore {
  private readonly awareness: Awareness;
  private readonly page: string;
  private pointers = NONE;
  private readonly heard = new Map<number, HeardChat>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(awareness: Awareness, page: string) {
    this.awareness = awareness;
    this.page = page;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    if (this.listeners.size === 0) {
      this.awareness.on('change', this.refresh);
    }
    this.listeners.add(listener);
    this.refresh();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.awareness.off('change', this.refresh);
        clearTimeout(this.timer);
      }
    };
  };

  readonly getSnapshot = (): readonly RemotePointer[] => this.pointers;

  private readonly refresh = (): void => {
    const states = this.awareness.getStates() as AwarenessStates;
    this.forgetGone(states);
    const now = Date.now();
    const next = remotePointersOf(
      states,
      this.awareness.clientID,
      this.page,
    ).map((pointer) => this.withoutOldChat(pointer, now));
    this.scheduleExpiry(now);
    if (samePointers(this.pointers, next)) {
      return;
    }
    this.pointers = next;
    for (const listener of this.listeners) {
      listener();
    }
  };

  private forgetGone(states: AwarenessStates): void {
    for (const clientId of this.heard.keys()) {
      if (!states.has(clientId)) {
        this.heard.delete(clientId);
      }
    }
  }

  private withoutOldChat(pointer: RemotePointer, now: number): RemotePointer {
    const { clientId, chat } = pointer;
    if (!chat) {
      return pointer;
    }
    const known = this.heard.get(clientId);
    const heard =
      known?.id === chat.id
        ? known
        : { id: chat.id, until: now + CURSOR_CHAT_VISIBLE_MS };
    this.heard.set(clientId, heard);
    return heard.until > now ? pointer : { ...pointer, chat: null };
  }

  private scheduleExpiry(now: number): void {
    clearTimeout(this.timer);
    const waits = [...this.heard.values()]
      .map(({ until }) => until - now)
      .filter((wait) => wait > 0);
    if (waits.length > 0) {
      this.timer = setTimeout(this.refresh, Math.min(...waits));
    }
  }
}
