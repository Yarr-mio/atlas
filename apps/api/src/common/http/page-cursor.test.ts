import { describe, expect, it } from 'vitest';
import {
  decodePageCursor,
  encodePageCursor,
} from '@/common/http/page-cursor.ts';

const ID = '0193a000-0000-7000-8000-000000000001';

describe('page cursor', () => {
  it('id를 감싸고 되돌린다', () => {
    const cursor = encodePageCursor(ID);
    expect(cursor).not.toContain(ID);
    expect(decodePageCursor(cursor)).toBe(ID);
  });

  it('id가 아닌 커서는 400 request.invalid', () => {
    expect(() => decodePageCursor('not-a-cursor')).toThrow(
      expect.objectContaining({ code: 'request.invalid', status: 400 }),
    );
  });
});
