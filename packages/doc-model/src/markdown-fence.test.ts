import { describe, expect, it } from 'vitest';
import { codeFenceTracker } from './markdown-fence.ts';

function codeLines(markdown: string): boolean[] {
  const inCode = codeFenceTracker();
  return markdown.split('\n').map((line) => inCode(line));
}

describe('코드 블록 펜스 판정', () => {
  it('``` · ~~~ 펜스는 여는 줄부터 닫는 줄까지 코드다', () => {
    expect(codeLines('a\n```ts\nb\n```\nc')).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(codeLines('~~~\nb\n~~~\nc')).toEqual([true, true, true, false]);
  });

  it('다른 글자나 더 짧은 펜스로는 닫히지 않는다', () => {
    expect(codeLines('````\n```\n~~~~\n````\nc')).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
  });

  it('앞 공백 3칸까지만 펜스이고 4칸은 아니다', () => {
    expect(codeLines('   ```\nb\n   ```')).toEqual([true, true, true]);
    expect(codeLines('    ```\nb')).toEqual([false, false]);
  });

  it('닫히지 않은 펜스는 끝까지 코드다', () => {
    expect(codeLines('a\n```\nb\n## c')).toEqual([false, true, true, true]);
  });
});
