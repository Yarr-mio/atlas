import { PresenceUser } from '@polaris/schema';
import type { Awareness } from 'y-protocols/awareness';
import { isEditing } from '@/shared/collab/collab-editing';

const USER_FIELD = 'user';

/** 다른 접속자 한 사람. editing은 그 사람의 연결 중 하나라도 최근에 편집했는지(I04) */
export interface PresencePeer extends PresenceUser {
  editing: boolean;
}

/** 같은 문서를 보는 사람들(C-13). self는 서버가 알려 준 나, others는 나를 뺀 다른 사람(사람마다 한 번) */
export interface CollabPresence {
  self: PresenceUser | null;
  others: PresencePeer[];
}

const EMPTY: CollabPresence = { self: null, others: [] };

/** awareness 상태 하나의 사람 정보(서버가 정한 것). 없거나 모양이 다르면 null */
export function presenceUserOf(
  state: Record<string, unknown>,
): PresenceUser | null {
  const user = PresenceUser.safeParse(state[USER_FIELD]);
  return user.success ? user.data : null;
}

/** awareness 상태 중 서버가 정한 사람 정보가 있는 것만 사람마다 한 번 모은다. 사람 정보가 없는 연결(에이전트 등)은 빠진다(AG-9) */
export function othersOf(
  states: Map<number, Record<string, unknown>>,
  ownClientId: number,
  selfId: string | null,
): PresencePeer[] {
  const byId = new Map<string, PresencePeer>();
  for (const [clientId, state] of states) {
    const user = presenceUserOf(state);
    if (clientId !== ownClientId && user && user.id !== selfId) {
      const editing = (byId.get(user.id)?.editing ?? false) || isEditing(state);
      byId.set(user.id, { ...user, editing });
    }
  }
  return [...byId.values()];
}

function samePeer(a: PresencePeer, b: PresencePeer | undefined): boolean {
  return (
    a.id === b?.id &&
    a.name === b.name &&
    a.color === b.color &&
    a.editing === b.editing
  );
}

function samePeers(a: PresencePeer[], b: PresencePeer[]): boolean {
  return a.length === b.length && a.every((peer, at) => samePeer(peer, b[at]));
}

/**
 * provider awareness를 외부 스토어(useSyncExternalStore)로 읽는다. 접속자가 그대로면 알리지 않는다:
 * 글 커서 · 마우스 포인터도 같은 awareness로 오므로 움직일 때마다 문서 화면을 다시 그리지 않게 한다
 */
export class CollabPresenceStore {
  private awareness: Awareness | null = null;
  private state: CollabPresence = EMPTY;
  private readonly listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): CollabPresence => this.state;

  attach(awareness: Awareness): void {
    this.awareness = awareness;
    awareness.on('change', this.refresh);
    this.announce();
  }

  detach(): void {
    this.awareness?.off('change', this.refresh);
    this.awareness = null;
    this.update(EMPTY);
  }

  /** 서버가 알려 준 내 정보를 awareness에 싣는다 */
  setSelf(user: PresenceUser): void {
    this.update({ ...this.state, self: user });
    this.announce();
  }

  private announce(): void {
    if (this.awareness && this.state.self) {
      this.awareness.setLocalStateField(USER_FIELD, this.state.self);
    }
    this.refresh();
  }

  private readonly refresh = (): void => {
    if (!this.awareness) {
      return;
    }
    const others = othersOf(
      this.awareness.getStates(),
      this.awareness.clientID,
      this.state.self?.id ?? null,
    );
    if (!samePeers(this.state.others, others)) {
      this.update({ ...this.state, others });
    }
  };

  private update(next: CollabPresence): void {
    this.state = next;
    for (const listener of this.listeners) {
      listener();
    }
  }
}
