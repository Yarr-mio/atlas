import { describe, expect, it } from 'vitest';
import {
  MCP_MAX_CHUNK_CHARS,
  MCP_MIN_CHUNK_CHARS,
  sliceMarkdownChunk,
} from '@/mcp/core/chunking.ts';

describe('sliceMarkdownChunk', () => {
  it('짧은 본문은 분할 없이 전체를 돌려준다', () => {
    const chunk = sliceMarkdownChunk('hello\nworld');
    expect(chunk).toEqual({
      content: 'hello\nworld',
      offset: 0,
      length: 11,
      totalChars: 11,
      truncated: false,
      nextOffset: null,
    });
  });

  it('긴 본문은 절반 이후의 줄바꿈 경계에서 분할하고 nextOffset을 돌려준다', () => {
    const line = 'a'.repeat(90);
    const text = Array.from({ length: 20 }, () => line).join('\n');
    const first = sliceMarkdownChunk(text, 0, MCP_MIN_CHUNK_CHARS);
    expect(first.truncated).toBe(true);
    expect(first.content.endsWith('\n')).toBe(true);
    expect(first.nextOffset).toBe(first.length);

    const second = sliceMarkdownChunk(
      text,
      first.nextOffset ?? 0,
      MCP_MIN_CHUNK_CHARS,
    );
    expect(first.content + second.content).toBe(text);
    expect(second.truncated).toBe(false);
    expect(second.nextOffset).toBeNull();
  });

  it('offset과 limit 범위를 안전하게 보정한다', () => {
    const text = 'x'.repeat(100);
    const fromNegative = sliceMarkdownChunk(text, -50, 10);
    expect(fromNegative.offset).toBe(0);
    expect(fromNegative.length).toBe(100);
    const hugeLimit = sliceMarkdownChunk(text, 200, MCP_MAX_CHUNK_CHARS * 5);
    expect(hugeLimit.offset).toBe(100);
    expect(hugeLimit.content).toBe('');
    expect(hugeLimit.truncated).toBe(false);
  });
});
