import type { ReactNode } from 'react';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';

export interface PointerBubbleProps {
  /** 층 왼쪽 위에서 잰 포인터 자리(px) */
  at: CanvasPoint;
  children: ReactNode;
}

/**
 * 내 포인터 오른쪽 아래에 말풍선을 붙인다. 포인터까지의 빈칸은 모자라면 줄어들어, 캔버스 오른쪽 · 아래 끝에서도
 * 말풍선이 잘리지 않고 안으로 당겨진다
 */
export function PointerBubble({ at, children }: PointerBubbleProps) {
  return (
    <div className="absolute inset-0 flex">
      <div className="min-w-0" style={{ flexBasis: at.x }} />
      <div className="flex shrink-0 flex-col">
        <div className="min-h-0" style={{ flexBasis: at.y }} />
        <div className="shrink-0 pt-4 pl-3">{children}</div>
      </div>
    </div>
  );
}
