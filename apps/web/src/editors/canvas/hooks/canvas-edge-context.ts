import { createContext, useContext } from 'react';
import type { CanvasEdgePatch } from '@/editors/canvas/lib/canvas-types';

/** 선 컴포넌트가 부르는 동작. React Flow 선은 id · data만 받으므로 문맥으로 내려 준다 */
export interface CanvasEdgeActions {
  readonly select: (id: string) => void;
  /** 없으면 선 이름 · 곡선을 고칠 수 없다 */
  readonly change?: (id: string, patch: CanvasEdgePatch) => void;
}

const NONE: CanvasEdgeActions = { select: () => undefined };

export const CanvasEdgeContext = createContext<CanvasEdgeActions>(NONE);

export function useCanvasEdgeActions(): CanvasEdgeActions {
  return useContext(CanvasEdgeContext);
}
