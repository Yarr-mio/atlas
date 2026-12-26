import { cdp } from 'vitest/browser';

const IME_KEY_CODE = 229;

/** 글자를 조합하는 도중에 Enter를 누른다. 조합은 끝나지 않은 채로 둔다(endComposing이 끝낸다) */
export async function composeWithEnter(text: string): Promise<void> {
  await cdp().send('Input.imeSetComposition', {
    text,
    selectionStart: text.length,
    selectionEnd: text.length,
  });
  await cdp().send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown',
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: IME_KEY_CODE,
  });
}

/** 조합하던 글자를 그대로 확정한다 */
export async function endComposing(text: string): Promise<void> {
  await cdp().send('Input.insertText', { text });
}
