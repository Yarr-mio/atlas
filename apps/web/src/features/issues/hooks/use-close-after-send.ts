import { useRef, useState } from 'react';

/** 보내는 동안 닫으면 숨기기만 한다. 결과(잇기 실패 · 만들기 실패)를 알릴 창이 남아 있어야 한다 */
export function useCloseAfterSend(sending: boolean, onClose: () => void) {
  const [hidden, setHidden] = useState(false);
  /** 보낸 뒤 부르는 콜백은 보낼 때의 값을 쥐고 있어, 그 사이 닫았는지는 ref로 읽는다 */
  const hiddenRef = useRef(false);
  const update = (next: boolean) => {
    hiddenRef.current = next;
    setHidden(next);
  };
  return {
    hidden,
    isHidden: () => hiddenRef.current,
    show: () => update(false),
    close: () => {
      if (sending) {
        update(true);
        return;
      }
      onClose();
    },
  };
}
