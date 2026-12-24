import { beforeEach } from 'vitest';

/**
 * 테스트 파일마다 자기 클립보드를 쓴다. 함께 도는 파일은 한 브라우저의 클립보드를 나눠 써서, 복사와 붙여넣기 사이에
 * 다른 파일이 복사하면 그 내용이 붙는다. 실제 키로 생긴 이벤트의 clipboardData를 이 파일 것으로 바꾼다.
 * 코드가 처리하지 않은 복사(입력칸의 기본 복사)의 글자는 담기지 않는다
 */
let clipboard = new DataTransfer();

const swapClipboard = (event: ClipboardEvent): void => {
  if (event.isTrusted) {
    Object.defineProperty(event, 'clipboardData', { value: clipboard });
  }
};

const startCopy = (event: ClipboardEvent): void => {
  if (event.isTrusted) {
    clipboard = new DataTransfer();
  }
  swapClipboard(event);
};

const BEFORE_APP = { capture: true };
window.addEventListener('copy', startCopy, BEFORE_APP);
window.addEventListener('cut', startCopy, BEFORE_APP);
window.addEventListener('paste', swapClipboard, BEFORE_APP);

beforeEach(() => {
  clipboard = new DataTransfer();
});
