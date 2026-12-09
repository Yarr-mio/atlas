import { describe, expect, it } from 'vitest';
import { cx } from '@/ui/cx';

describe('cx', () => {
  it('참인 클래스만 공백으로 잇는다', () => {
    expect(cx('a', false, null, undefined, '', 'b')).toBe('a b');
  });
});
