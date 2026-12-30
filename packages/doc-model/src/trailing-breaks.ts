const LINE_BREAK = '\n';

/** 끝에 이어진 줄바꿈을 뺀다. `/\n+$/`는 끝이 아닌 긴 빈 줄마다 다시 훑어 느려진다 */
export function withoutTrailingBreaks(text: string): string {
  let end = text.length;
  while (end > 0 && text[end - 1] === LINE_BREAK) {
    end -= 1;
  }
  return text.slice(0, end);
}
