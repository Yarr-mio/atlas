import { describe, expect, it } from 'vitest';
import { formatCount } from '@/shared/number-format';

describe('개수 표시', () => {
  it('천 단위에 쉼표를 넣는다', () => {
    expect(formatCount(5000)).toBe('5,000');
    expect(formatCount(12)).toBe('12');
  });
});
