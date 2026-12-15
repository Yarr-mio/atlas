import { Handle, Position } from '@xyflow/react';

export interface CanvasDropZoneProps {
  /** 노드 안에서 고유한 연결점 id. 편집기가 이 id를 실제 끝(예: 행 id)으로 바꿔 읽는다 */
  id: string;
}

/**
 * 끄는 선을 놓는 넓은 자리(예: 정책 행 전체). 부모를 덮는 보이지 않는 연결점이라 여기서 끌기를 시작할 수는 없고,
 * 선을 끄는 동안에만 포인터를 받는다. 놓을 수 있는 자리 위에 오면 강조한다 [정책 · 흐름(W06-09)]
 */
export function CanvasDropZone({ id }: CanvasDropZoneProps) {
  return (
    <Handle
      id={id}
      type="source"
      position={Position.Right}
      isConnectableStart={false}
      aria-hidden
      className="canvas-drop-zone"
    />
  );
}
