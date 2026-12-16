import {
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

/** 표 카드 루트 표시. 캔버스 배율을 잴 때 쓴다 */
export const CARD_ATTRIBUTE = 'data-policy-card';

export const ResizeAxis = { Width: 'width', Height: 'height' } as const;
export type ResizeAxis = (typeof ResizeAxis)[keyof typeof ResizeAxis];

export interface ResizePreview {
  readonly id: string;
  readonly size: number;
}

export interface ResizeStart {
  readonly id: string;
  readonly axis: ResizeAxis;
  readonly size: number;
  readonly min: number;
  readonly commit: (size: number) => void;
}

/** 화면 px ÷ 캔버스 px. 카드가 확대 · 축소돼 그려지므로 끈 거리를 이것으로 나눈다 */
function scaleOf(element: Element): number {
  const card = element.closest<HTMLElement>(`[${CARD_ATTRIBUTE}]`);
  if (!card || card.offsetWidth === 0) {
    return 1;
  }
  return card.getBoundingClientRect().width / card.offsetWidth;
}

/**
 * 열 너비 · 행 높이 끌기(POL-26). 끄는 동안은 화면에만 보이고, 놓을 때 문서에 한 번 쓴다.
 * 포인터 취소(pointercancel)는 쓰지 않고 끝낸다. 끄는 중에 화면에서 빠지면 리스너만 뗀다
 */
export function useResize() {
  const [preview, setPreview] = useState<ResizePreview | null>(null);
  const detach = useRef<(() => void) | null>(null);
  useEffect(() => {
    const active = detach;
    return () => active.current?.();
  }, []);

  const start = useCallback(
    (event: PointerEvent<HTMLElement>, input: ResizeStart) => {
      event.preventDefault();
      event.stopPropagation();
      detach.current?.();
      const scale = scaleOf(event.currentTarget);
      const along = (e: { clientX: number; clientY: number }) =>
        input.axis === ResizeAxis.Width ? e.clientX : e.clientY;
      const origin = along(event);
      const sizeAt = (e: globalThis.PointerEvent) =>
        Math.max(
          input.min,
          Math.round(input.size + (along(e) - origin) / scale),
        );
      const move = (e: globalThis.PointerEvent) =>
        setPreview({ id: input.id, size: sizeAt(e) });
      const remove = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        detach.current = null;
      };
      const cancel = () => {
        remove();
        setPreview(null);
      };
      const up = (e: globalThis.PointerEvent) => {
        cancel();
        const size = sizeAt(e);
        if (size !== input.size) {
          input.commit(size);
        }
      };
      detach.current = remove;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
    },
    [],
  );

  return { preview, start };
}
