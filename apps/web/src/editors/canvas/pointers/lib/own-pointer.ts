import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';

/** 캔버스 위 내 포인터 자리 하나 */
export interface OwnPointerSpot {
  /** 화면 좌표(clientX · clientY) */
  readonly client: CanvasPoint;
  /** 캔버스 바탕 왼쪽 위에서 잰 자리(px) */
  readonly local: CanvasPoint;
}

/** 캔버스 위 내 포인터를 외부 스토어로 둔다. 움직여도 구독한 말풍선만 다시 그린다 */
export class OwnPointer {
  private spot: OwnPointerSpot | null = null;
  private lastSpot: OwnPointerSpot | null = null;
  private readonly listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** 지금 자리. 캔버스 밖이면 null */
  readonly current = (): OwnPointerSpot | null => this.spot;

  /** 마지막으로 캔버스 위에 있던 자리. 벗어난 뒤에도 남는다 */
  readonly last = (): OwnPointerSpot | null => this.lastSpot;

  move(spot: OwnPointerSpot): void {
    this.spot = spot;
    this.lastSpot = spot;
    this.notify();
  }

  leave(): void {
    if (this.spot) {
      this.spot = null;
      this.notify();
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
