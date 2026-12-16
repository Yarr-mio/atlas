const PANE_SELECTOR = '.react-flow__pane';

/** 휠 이벤트를 받은 덮개 */
interface OverlayWheel {
  readonly currentTarget: HTMLElement;
  readonly nativeEvent: WheelEvent;
}

/** 휠은 아래 캔버스로 넘겨 도구를 고른 채로도 화면 이동 · 확대가 된다 */
export function passWheel({ currentTarget, nativeEvent }: OverlayWheel): void {
  currentTarget.parentElement
    ?.querySelector(PANE_SELECTOR)
    ?.dispatchEvent(new WheelEvent(nativeEvent.type, nativeEvent));
}
