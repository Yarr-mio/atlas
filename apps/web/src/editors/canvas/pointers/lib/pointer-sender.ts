import { CANVAS_POINTER_FIELD, type CanvasPointer } from '@polaris/schema';
import type { Awareness } from 'y-protocols/awareness';
import type { CanvasPoint } from '@/editors/canvas/lib/canvas-types';
import { POINTER_SEND_INTERVAL_MS } from '@/editors/canvas/pointers/lib/pointer-config';

/** 내 포인터 자리(캔버스 좌표)를 간격을 두고 awareness에 싣는다(CM-9). Y.Doc에는 쓰지 않는다 */
export class PointerSender {
  private readonly awareness: Awareness;
  private readonly page: string;
  private sent: CanvasPoint | null = null;
  private waiting: CanvasPoint | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(awareness: Awareness, page: string) {
    this.awareness = awareness;
    this.page = page;
  }

  move(point: CanvasPoint): void {
    this.waiting = point;
    if (this.timer === undefined) {
      this.flush();
    }
  }

  /** 포인터가 캔버스를 벗어났다. 간격을 기다리지 않고 바로 내린다 */
  leave(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.waiting = null;
    if (this.sent) {
      this.sent = null;
      this.awareness.setLocalStateField(CANVAS_POINTER_FIELD, null);
    }
  }

  private readonly flush = (): void => {
    this.timer = undefined;
    const point = this.waiting;
    this.waiting = null;
    if (!point || (point.x === this.sent?.x && point.y === this.sent.y)) {
      return;
    }
    this.sent = point;
    const pointer: CanvasPointer = { page: this.page, x: point.x, y: point.y };
    this.awareness.setLocalStateField(CANVAS_POINTER_FIELD, pointer);
    this.timer = setTimeout(this.flush, POINTER_SEND_INTERVAL_MS);
  };
}
