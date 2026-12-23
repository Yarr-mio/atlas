import type { KeyboardEvent } from 'react';

/** 입력기가 처리하는 키의 keyCode. Safari는 조합을 끝내는 Enter를 isComposing 없이 이 값으로만 알린다 */
const IME_KEY_CODE = 229;

type KeyEvent = Pick<KeyboardEvent, 'keyCode'> & {
  nativeEvent: Pick<globalThis.KeyboardEvent, 'isComposing'>;
};

/** 한글 같은 조합 입력에 쓰인 키인가. 그렇다면 단축키 · Enter로 다루지 않는다 */
export function isComposingKey(event: KeyEvent): boolean {
  return event.nativeEvent.isComposing || event.keyCode === IME_KEY_CODE;
}
