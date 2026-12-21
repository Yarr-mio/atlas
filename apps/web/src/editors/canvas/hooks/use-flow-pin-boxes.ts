import {
  type InternalNode,
  useInternalNodes,
  useReactFlow,
  useViewport,
} from '@xyflow/react';
import { useCallback, useMemo } from 'react';
import {
  type PinBox,
  type PinPoint,
  type PinRatio,
  pinRatio,
} from '@/editors/canvas/lib/comment-pins';

/** 노드 상자(캔버스 좌표). 크기는 문서가 정한 크기, 없으면 잰 크기(재는 것은 한 박자 늦다) */
function flowBox(node: InternalNode): PinBox {
  const { x, y } = node.internals.positionAbsolute;
  return {
    x,
    y,
    width: node.width ?? node.measured.width ?? 0,
    height: node.height ?? node.measured.height ?? 0,
  };
}

export interface FlowPinBoxes {
  /** 요소의 화면 상자(층 기준 px). 지운 · 없는 요소면 null */
  screenBox: (itemKey: string) => PinBox | null;
  /** 누른 화면 좌표 → 그 요소 안 상대 위치 */
  ratioAt: (itemKey: string, client: PinPoint) => PinRatio | null;
}

/**
 * 핀을 그릴 요소들의 상자(React Flow). 요소를 옮기거나 키우면 다시 셈해 핀이 따라가고,
 * 화면 이동 · 확대에도 같은 자리에 있다
 */
export function useFlowPinBoxes(itemKeys: readonly string[]): FlowPinBoxes {
  const nodes = useInternalNodes(itemKeys);
  const { x, y, zoom } = useViewport();
  const { getInternalNode, screenToFlowPosition } = useReactFlow();
  const byId = useMemo(
    () => new Map(nodes.map((node) => [node.id, flowBox(node)])),
    [nodes],
  );
  const screenBox = useCallback(
    (itemKey: string): PinBox | null => {
      const box = byId.get(itemKey);
      return box
        ? {
            x: box.x * zoom + x,
            y: box.y * zoom + y,
            width: box.width * zoom,
            height: box.height * zoom,
          }
        : null;
    },
    [byId, x, y, zoom],
  );
  const ratioAt = useCallback(
    (itemKey: string, client: PinPoint) => {
      const node = getInternalNode(itemKey);
      return node
        ? pinRatio(flowBox(node), screenToFlowPosition(client))
        : null;
    },
    [getInternalNode, screenToFlowPosition],
  );
  return { screenBox, ratioAt };
}
