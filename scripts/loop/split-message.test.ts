import { describe, expect, it } from 'vitest';
import { DISCORD_MESSAGE_LIMIT, splitMessage } from './split-message.ts';

const LIMIT = DISCORD_MESSAGE_LIMIT;

describe('splitMessage', () => {
  it('limit 이하면 한 조각', () => {
    expect(splitMessage('# 제목\n\n본문')).toEqual(['# 제목\n\n본문']);
  });

  it('정확히 2000자는 나누지 않는다', () => {
    const text = 'a'.repeat(LIMIT);
    expect(splitMessage(text)).toEqual([text]);
  });

  it('문단을 합쳐 정확히 2000자면 한 조각, 2001자면 문단 경계에서 나눈다', () => {
    const first = 'a'.repeat(1000);
    const exact = `${first}\n\n${'b'.repeat(998)}`;
    expect(exact.length).toBe(LIMIT);
    expect(splitMessage(exact)).toEqual([exact]);
    const over = 'b'.repeat(999);
    expect(splitMessage(`${first}\n\n${over}`)).toEqual([first, over]);
  });

  it('여러 문단을 limit 이하로 묶는다', () => {
    const paragraphs = Array.from({ length: 10 }, (_, i) =>
      String(i).repeat(500),
    );
    const chunks = splitMessage(paragraphs.join('\n\n'));
    expect(chunks.every((chunk) => chunk.length <= LIMIT)).toBe(true);
    expect(chunks.join('\n\n')).toBe(paragraphs.join('\n\n'));
    expect(chunks).toHaveLength(4);
  });

  it('긴 문단은 줄 단위로 나눈다', () => {
    const lines = Array.from(
      { length: 30 },
      (_, i) => `- 항목 ${i} ${'x'.repeat(100)}`,
    );
    const chunks = splitMessage(lines.join('\n'));
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= LIMIT)).toBe(true);
    expect(chunks.join('\n')).toBe(lines.join('\n'));
  });

  it('줄 하나가 limit을 넘으면 글자 단위로 자른다', () => {
    const text = 'z'.repeat(LIMIT * 2 + 10);
    const chunks = splitMessage(text);
    expect(chunks.map((chunk) => chunk.length)).toEqual([LIMIT, LIMIT, 10]);
  });

  it('서로게이트 쌍을 가르지 않는다', () => {
    const text = `${'a'.repeat(LIMIT - 1)}😀b`;
    const chunks = splitMessage(text);
    expect(chunks).toEqual(['a'.repeat(LIMIT - 1), '😀b']);
  });

  it('빈 줄이 여러 개여도 빈 조각을 만들지 않는다', () => {
    expect(splitMessage('\n\n가\n\n\n\n나\n\n')).toEqual(['가\n\n나']);
  });
});
