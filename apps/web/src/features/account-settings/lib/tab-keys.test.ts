import { describe, expect, it } from 'vitest';
import { tabForKey } from '@/features/account-settings/lib/tab-keys';

const TABS = ['a', 'b', 'c'] as const;
const NO_MODIFIER = {
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
};

describe('tabForKey', () => {
  it.each([
    ['a', 'ArrowRight', 'b'],
    ['c', 'ArrowRight', 'a'],
    ['b', 'ArrowLeft', 'a'],
    ['a', 'ArrowLeft', 'c'],
    ['b', 'Home', 'a'],
    ['b', 'End', 'c'],
  ] as const)('%s에서 %s를 누르면 %s로 간다', (current, key, next) => {
    expect(tabForKey(TABS, current, { ...NO_MODIFIER, key })).toBe(next);
  });

  it.each(['ArrowDown', 'ArrowUp', 'Enter', 'Tab'])(
    '%s는 이동 키가 아니다',
    (key) => {
      expect(tabForKey(TABS, 'b', { ...NO_MODIFIER, key })).toBeNull();
    },
  );

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)(
    '%s와 함께 누른 방향키는 브라우저에 맡긴다',
    (modifier) => {
      expect(
        tabForKey(TABS, 'b', {
          ...NO_MODIFIER,
          [modifier]: true,
          key: 'ArrowLeft',
        }),
      ).toBeNull();
    },
  );
});
