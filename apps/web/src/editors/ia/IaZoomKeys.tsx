import { useReactFlow } from '@xyflow/react';
import { useEffect } from 'react';

const ZOOM_IN_KEYS: ReadonlySet<string> = new Set(['+', '=']);
const ZOOM_OUT_KEY = '-';
const ACTUAL_SIZE_KEY = '0';
const ACTUAL_SIZE = 1;

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement)
  );
}

/** 키 `+` · `-` · `0`(100%)로 확대 · 축소(IA-11). 입력칸에서 친 글자는 건드리지 않는다. Canvas 안에서 그린다 */
export function IaZoomKeys() {
  const flow = useReactFlow();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        isTyping(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      if (ZOOM_IN_KEYS.has(event.key)) {
        void flow.zoomIn();
      } else if (event.key === ZOOM_OUT_KEY) {
        void flow.zoomOut();
      } else if (event.key === ACTUAL_SIZE_KEY) {
        void flow.zoomTo(ACTUAL_SIZE);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [flow]);
  return null;
}
