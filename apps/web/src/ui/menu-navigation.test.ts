import { describe, expect, it } from 'vitest';
import { isMenuNavigationKey, nextMenuIndex } from '@/ui/menu-navigation';

describe('nextMenuIndex', () => {
  it('아래 화살표는 다음 항목, 마지막에서는 첫 항목', () => {
    expect(nextMenuIndex(0, 3, 'ArrowDown')).toBe(1);
    expect(nextMenuIndex(2, 3, 'ArrowDown')).toBe(0);
    expect(nextMenuIndex(-1, 3, 'ArrowDown')).toBe(0);
  });

  it('위 화살표는 이전 항목, 첫 항목에서는 마지막', () => {
    expect(nextMenuIndex(2, 3, 'ArrowUp')).toBe(1);
    expect(nextMenuIndex(0, 3, 'ArrowUp')).toBe(2);
    expect(nextMenuIndex(-1, 3, 'ArrowUp')).toBe(2);
  });

  it('Home · End는 처음 · 끝', () => {
    expect(nextMenuIndex(1, 3, 'Home')).toBe(0);
    expect(nextMenuIndex(1, 3, 'End')).toBe(2);
  });

  it('항목이 없으면 -1', () => {
    expect(nextMenuIndex(0, 0, 'ArrowDown')).toBe(-1);
  });
});

describe('isMenuNavigationKey', () => {
  it('이동 키만 참', () => {
    expect(isMenuNavigationKey('ArrowDown')).toBe(true);
    expect(isMenuNavigationKey('Enter')).toBe(false);
  });
});
