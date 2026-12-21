import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { ExportPage } from '@/shared/export/lib/pdf-pages';

/** 지금 화면의 캔버스 문서 전체를 그림으로 담는다 */
export type CanvasCapture = () => Promise<ExportPage>;

/** 캔버스가 담기 함수를 걸거나(attached) 뗀다 */
export type RegisterCanvasCapture = (
  capture: CanvasCapture,
  attached: boolean,
) => void;

export const CanvasCaptureContext = createContext<RegisterCanvasCapture | null>(
  null,
);

/** 문서 화면이 들고 있는 담기 함수(캔버스가 그려져 있는 동안만 있다)와 거는 곳 */
export function useCanvasCaptureState(): {
  capture: CanvasCapture | null;
  register: RegisterCanvasCapture;
} {
  const [capture, setCapture] = useState<CanvasCapture | null>(null);
  const register = useCallback<RegisterCanvasCapture>((next, attached) => {
    setCapture((current) => {
      if (attached) {
        return next;
      }
      return current === next ? null : current;
    });
  }, []);
  return { capture, register };
}

/** 캔버스가 그려져 있는 동안 담기 함수를 문서 화면에 건다. 문서 화면 밖이면 아무것도 하지 않는다 */
export function useProvideCanvasCapture(capture: CanvasCapture): void {
  const register = useContext(CanvasCaptureContext);
  useEffect(() => {
    if (!register) {
      return undefined;
    }
    register(capture, true);
    return () => register(capture, false);
  }, [register, capture]);
}
