import {
  QA_TC_SELECTION_FIELD,
  QaTcSelection,
  type PresenceColor,
} from '@polaris/schema';
import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import { presenceUserOf } from '@/shared/collab';

export interface QaTcPeerSelection {
  clientId: number;
  userId: string;
  name: string;
  color: PresenceColor;
  selection: QaTcSelection;
}

export interface QaTcLocation {
  sheetId: string;
  rowId: string | null;
  columnId: string | null;
}

const EMPTY: QaTcPeerSelection[] = [];

function peersOf(awareness: Awareness): QaTcPeerSelection[] {
  const peers: QaTcPeerSelection[] = [];
  for (const [clientId, state] of awareness.getStates()) {
    if (clientId === awareness.clientID) {
      continue;
    }
    const user = presenceUserOf(state);
    const selection = QaTcSelection.safeParse(state[QA_TC_SELECTION_FIELD]);
    if (user && selection.success && selection.data.sheetId !== null) {
      peers.push({
        clientId,
        userId: user.id,
        name: user.name,
        color: user.color,
        selection: selection.data,
      });
    }
  }
  return peers;
}

/** 다른 접속의 작성 위치와 내 작성 위치 알림 */
export function useQaTcSelection(awareness: Awareness | null) {
  const cache = useRef({ key: '', snapshot: EMPTY });
  const store = useMemo(
    () => ({
      subscribe: (listener: () => void) => {
        awareness?.on('change', listener);
        return () => awareness?.off('change', listener);
      },
      getSnapshot: () => {
        const next = awareness ? peersOf(awareness) : EMPTY;
        const nextKey = JSON.stringify(next);
        if (nextKey !== cache.current.key) {
          cache.current = { key: nextKey, snapshot: next };
        }
        return cache.current.snapshot;
      },
    }),
    [awareness],
  );

  const peers = useSyncExternalStore(store.subscribe, store.getSnapshot);

  const publish = useCallback(
    (location: QaTcLocation | null) => {
      awareness?.setLocalStateField(
        QA_TC_SELECTION_FIELD,
        location ?? { sheetId: null, rowId: null, columnId: null },
      );
    },
    [awareness],
  );

  return { peers, publish };
}

/** 같은 위치의 작성자를 사용자마다 한 번 모음 */
export function peersAt(
  peers: readonly QaTcPeerSelection[],
  location: QaTcLocation,
): QaTcPeerSelection[] {
  const seen = new Set<string>();
  return peers.filter((peer) => {
    const samePlace =
      peer.selection.sheetId === location.sheetId &&
      peer.selection.rowId === location.rowId &&
      peer.selection.columnId === location.columnId;
    if (!samePlace || seen.has(peer.userId)) {
      return false;
    }
    seen.add(peer.userId);
    return true;
  });
}
