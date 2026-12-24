import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { COPY_KEYS, PASTE_KEYS } from '@/shared/testing/keys';

const PLAIN_TEXT = 'text/plain';
const MINE = '내가 복사한 글자';
const THEIRS = '다른 파일이 복사한 글자';

afterEach(() => {
  document.body.replaceChildren();
});

/** 다른 테스트 파일처럼 이 창의 이벤트를 거치지 않고 브라우저 클립보드를 덮는다 */
async function copyElsewhere(text: string) {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const input = frame.contentDocument!.createElement('textarea');
  frame.contentDocument!.body.append(input);
  input.value = text;
  input.focus();
  input.select();
  await userEvent.keyboard(COPY_KEYS);
}

it('복사와 붙여넣기 사이에 다른 곳에서 복사해도 이 파일이 복사한 것이 붙는다', async () => {
  const input = document.createElement('textarea');
  document.body.append(input);
  const pasted: (string | undefined)[] = [];
  input.addEventListener('copy', (event) => {
    event.clipboardData?.setData(PLAIN_TEXT, MINE);
    event.preventDefault();
  });
  input.addEventListener('paste', (event) => {
    pasted.push(event.clipboardData?.getData(PLAIN_TEXT));
  });

  input.focus();
  await userEvent.keyboard(COPY_KEYS);
  await copyElsewhere(THEIRS);
  input.focus();
  await userEvent.keyboard(PASTE_KEYS);

  expect(pasted).toEqual([MINE]);
  // 진짜 클립보드는 덮였다: 브라우저의 기본 붙여넣기는 그 글자를 넣는다
  expect(input.value).toBe(THEIRS);
});
