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
    /** 공통 캔버스 칸: 손이면 끌기 = 화면 이동, 나머지는 편집기가 왼쪽 버튼을 직접 처리한다(고르기 층 · 그리기 덮개) */
    pointerProps: {
      pointerTool:
        active === DesignTool.Hand
          ? CanvasPointerTool.Hand
          : CanvasPointerTool.Manual,
    },
    /** 선택 도구라 고르기 층이 포인터를 받는다 */
    selecting: active === DesignTool.Select,
  };
}
