import { describe, expect, it } from 'vitest';
import {
  CanvasPointer,
  CURSOR_CHAT_MAX_LENGTH,
  CursorChat,
} from './document.ts';

const ID = '0193f6b0-0000-7000-8000-000000000001';

describe('캔버스 포인터 (CM-9)', () => {
  it('페이지와 숫자 좌표만 받는다', () => {
    const pointer = { page: 'document', x: -12.5, y: 40 };
    expect(CanvasPointer.parse(pointer)).toEqual(pointer);
    for (const wrong of [
      null,
      { ...pointer, page: '' },
      { ...pointer, x: '1' },
      { ...pointer, y: Number.NaN },
      { ...pointer, x: Number.POSITIVE_INFINITY },
      { page: 'document', x: 1 },
    ]) {
      expect(CanvasPointer.safeParse(wrong).success).toBe(false);
    }
  });
});

describe('커서챗 (CM-10)', () => {
  it('앞뒤 빈칸을 떼고, 빈 글 · 상한을 넘는 글은 받지 않는다', () => {
    const longest = '가'.repeat(CURSOR_CHAT_MAX_LENGTH);
    expect(CursorChat.parse({ id: ID, text: ' 여기요 ' }).text).toBe('여기요');
    expect(CursorChat.safeParse({ id: ID, text: longest }).success).toBe(true);
    for (const wrong of [
      { id: ID, text: `${longest}가` },
      { id: ID, text: '   ' },
      { id: 'not-a-uuid', text: '여기요' },
      { id: ID, text: { html: '<b>' } },
    ]) {
      expect(CursorChat.safeParse(wrong).success).toBe(false);
    }
  });
});
