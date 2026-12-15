import { Handle, Position } from '@xyflow/react';

export const CanvasHandleSide = {
  Left: Position.Left,
  Right: Position.Right,
  Top: Position.Top,
  Bottom: Position.Bottom,
} as const;
export type CanvasHandleSide =
  (typeof CanvasHandleSide)[keyof typeof CanvasHandleSide];

export interface CanvasHandleProps {
  /** 노드 안에서 고유한 연결점 id(예: 행 id). 선 끝이 이 id를 가리킨다 */
  id: string;
  side: CanvasHandleSide;
  label: string;
}

/**
 * 연결점(○). 노드 · 행 · 요소 어디든 놓고, 다른 연결점까지 끌면 onConnect가 불린다.
 * 어느 쪽에서 시작해도 되도록 모두 source다(ConnectionMode.Loose)
 */
export function CanvasHandle({ id, side, label }: CanvasHandleProps) {
  return (
    <Handle
      id={id}
      type="source"
      position={side}
      aria-label={label}
      className="canvas-handle"
    />
  );
}
