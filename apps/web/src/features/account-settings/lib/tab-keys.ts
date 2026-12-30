import {
  MENU_KEY,
  type MenuNavigationKey,
  nextMenuIndex,
} from '@/ui/menu-navigation';

/** 가로로 놓인 탭의 이동 키. 끝에서 반대쪽으로 도는 규칙은 메뉴와 같다 */
const TAB_KEYS: ReadonlyMap<string, MenuNavigationKey> = new Map([
  ['ArrowRight', MENU_KEY.down],
  ['ArrowLeft', MENU_KEY.up],
  ['Home', MENU_KEY.home],
  ['End', MENU_KEY.end],
]);

interface TabKeyEvent {
  readonly key: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
}

/** 키로 옮겨 갈 탭. 이동 키가 아니거나 조합키(⌥← 뒤로 가기 등)와 함께 누르면 null이다 */
export function tabForKey<T>(
  tabs: readonly T[],
  current: T,
  event: TabKeyEvent,
): T | null {
  const key = TAB_KEYS.get(event.key);
  if (
    key === undefined ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return null;
  }
  return tabs[nextMenuIndex(tabs.indexOf(current), tabs.length, key)] ?? null;
}
