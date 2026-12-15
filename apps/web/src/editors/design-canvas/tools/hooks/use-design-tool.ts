import { useCallback, useState } from 'react';
import { CanvasPointerTool } from '@/editors/canvas';
import {
  DesignTool,
  type DrawTool,
  isDrawTool,
} from '@/editors/design-canvas/tools/lib/design-tools';

/** 고른 도구와 Space를 누르는 동안의 손(CV-1) */
export function useDesignTool() {
  const [tool, setTool] = useState<DesignTool>(DesignTool.Select);
  const [handHeld, setHandHeld] = useState(false);
  const active = handHeld ? DesignTool.Hand : tool;
  const reset = useCallback(() => setTool(DesignTool.Select), []);
  const drawing: DrawTool | typeof DesignTool.Text | null =
    isDrawTool(active) || active === DesignTool.Text ? active : null;
  return {
    tool: active,
    setTool,
    reset,
    holdHand: setHandHeld,
    drawing,
    /** 손이면 끌기 = 화면 이동이고 노드를 옮기지 않는다. 선택은 공통 캔버스 기본(끌기 = 화면 이동 · 노드 옮기기) */
    pointerTool:
      active === DesignTool.Hand ? CanvasPointerTool.Hand : undefined,
  };
}
