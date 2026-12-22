import type { KeyboardEvent } from 'react';

const ENTER = 'Enter';

/** 새 이슈 창은 폼이라 팝오버 안 글 칸 · 체크박스의 Enter가 이슈를 만든다. 그것을 막는다(버튼의 Enter는 그대로) */
export function keepForm(event: KeyboardEvent<HTMLElement>) {
  if (event.key === ENTER && event.target instanceof HTMLInputElement) {
    event.preventDefault();
  }
}
