export const MENU_NAVIGATION_KEYS = [
  'ArrowDown',
  'ArrowUp',
  'Home',
  'End',
] as const;

export type MenuNavigationKey = (typeof MENU_NAVIGATION_KEYS)[number];

export function isMenuNavigationKey(key: string): key is MenuNavigationKey {
  return (MENU_NAVIGATION_KEYS as readonly string[]).includes(key);
}

/** 키에 따라 다음에 포커스할 항목 위치를 돌려준다. 끝에서는 반대쪽으로 돈다. current가 -1이면 아무 항목에도 포커스가 없다. */
export function nextMenuIndex(
  current: number,
  count: number,
  key: MenuNavigationKey,
): number {
  if (count === 0) {
    return -1;
  }
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'ArrowDown':
      return (current + 1) % count;
    case 'ArrowUp':
      return current <= 0 ? count - 1 : current - 1;
  }
}
