import { useReactFlowStoreApi } from '@xyflow/react';
import { useCallback, useEffect, useRef } from 'react';

const ESCAPE = 'Escape';
const POINTER_UP_EVENTS = ['pointerup', 'mouseup'] as const;

/**
 * Esc로 잇기 취소(POL-8): 끄는 중인 선 · 누른 첫 연결점을 지운다.
 * 끄는 중이면 놓기를 대신 보내 끌기를 끝내고, 그 끌기가 부르는 onConnect는 무시한다
 */
export function useConnectionCancel() {
  const { optionsStore, connectionStore } = useReactFlowStoreApi();
  const cancelled = useRef(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== ESCAPE) {
        return;
      }
      const { connection, connectionClickStartHandle } =
        connectionStore.getState();
      if (!connection.inProgress && !connectionClickStartHandle) {
        return;
      }
      const options = optionsStore.getState();
      options.updateConnectionClickStart(null);
      if (connection.inProgress) {
        cancelled.current = true;
        for (const type of POINTER_UP_EVENTS) {
          document.dispatchEvent(new MouseEvent(type, { bubbles: true }));
        }
        options.cancelConnection();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [optionsStore, connectionStore]);

  const onConnectStart = useCallback(() => {
    cancelled.current = false;
  }, []);
  /** 이 잇기를 버려야 하는지(Esc 뒤 끌기 끝) */
  const consumeCancelled = useCallback(() => {
    const value = cancelled.current;
    cancelled.current = false;
    return value;
  }, []);
  return { onConnectStart, consumeCancelled };
}
