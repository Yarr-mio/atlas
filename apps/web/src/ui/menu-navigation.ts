export const MENU_KEY = {
  down: 'ArrowDown',
  up: 'ArrowUp',
  home: 'Home',
  end: 'End',
} as const;

export type MenuNavigationKey = (typeof MENU_KEY)[keyof typeof MENU_KEY];

const MENU_NAVIGATION_KEYS: readonly string[] = Object.values(MENU_KEY);

export function isMenuNavigationKey(key: string): key is MenuNavigationKey {
  return MENU_NAVIGATION_KEYS.includes(key);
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
    case MENU_KEY.home:
      return 0;
    case MENU_KEY.end:
      return count - 1;
    case MENU_KEY.down:
      return (current + 1) % count;
    case MENU_KEY.up:
      return current <= 0 ? count - 1 : current - 1;
  }
}

interface NavigationEvent {
  readonly key: string;
  readonly currentTarget: Element;
  preventDefault(): void;
}

// 리뷰(2026-12-17): 메뉴 · 고르기 칸 · 캔버스 우클릭 메뉴가 각자 두던 moveFocus(같은 본문 3벌)를 모았다. 항목 선택자는 부르는 쪽이 그대로 넘긴다
/** 메뉴 이동 키면 기본 동작을 막고, 키를 받은 칸 안 selector 항목 사이로 포커스를 옮긴다 */
export function moveMenuFocus(event: NavigationEvent, selector: string): void {
  if (!isMenuNavigationKey(event.key)) {
    return;
  }
  event.preventDefault();
  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(selector),
  );
  const current = items.findIndex((item) => item === document.activeElement);
  items[nextMenuIndex(current, items.length, event.key)]?.focus();
}
