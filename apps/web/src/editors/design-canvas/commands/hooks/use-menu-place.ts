import type { ScreenPoint } from '@polaris/doc-model';
import {
  type CSSProperties,
  type RefObject,
  useLayoutEffect,
  useState,
} from 'react';
import {
  type MenuPlace,
  placeMenu,
} from '@/editors/design-canvas/commands/lib/menu-place';

/** 펼친 메뉴의 크기를 재어 창 안 자리(placeMenu)를 정한다. 재기 전에는 누른 점 */
export function useMenuPlace(
  ref: RefObject<HTMLElement | null>,
  { x, y }: ScreenPoint,
): CSSProperties {
  const [place, setPlace] = useState<MenuPlace | null>(null);
  useLayoutEffect(() => {
    const menu = ref.current;
    if (!menu) {
      return;
    }
    setPlace(
      placeMenu(
        { x, y },
        { width: menu.offsetWidth, height: menu.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [ref, x, y]);
  return place ?? { left: x, top: y };
}
