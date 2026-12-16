import { useReactFlow } from '@xyflow/react';
import { type RefObject, useEffect } from 'react';
import { isIaKeyTarget } from '@/editors/ia/lib/ia-key-target';
import { useRightPanelSlot } from '@/shared/right-panel';

const ZOOM_IN_KEYS: ReadonlySet<string> = new Set(['+', '=']);
const ZOOM_OUT_KEY = '-';
const ACTUAL_SIZE_KEY = '0';
const ACTUAL_SIZE = 1;

export interface IaZoomKeysProps {
  /** 편집기 바탕. 이 안(과 오른쪽 패널)에서 온 키만 받는다 */
  scope: RefObject<Element | null>;
}

/** 키 `+` · `-` · `0`(100%)로 확대 · 축소(IA-11). 입력칸 · 열린 창에서 친 글자는 건드리지 않는다. Canvas 안에서 그린다 */
export function IaZoomKeys({ scope }: IaZoomKeysProps) {
  const flow = useReactFlow();
  const panel = useRightPanelSlot();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !isIaKeyTarget(event.target, scope.current, panel) ||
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
  }, [flow, scope, panel]);
  return null;
}
