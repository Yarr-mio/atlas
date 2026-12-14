import { SseEntity, type SseEvent } from '@polaris/schema';
import { canReceive, type Viewer } from '@/events/audience.ts';
import type { SseStream } from '@/events/sse-stream.ts';

/** 지금 역할을 다시 읽는다. 팀에서 빠졌으면 null */
export type ReloadViewer = () => Promise<Viewer | null>;

/** 한 사람의 스트림: 받는 사람 규칙으로 거르고, 내 멤버십이 바뀌면 역할을 다시 읽거나 닫는다 */
export class EventConnection {
  private viewer: Viewer;
  private readonly stream: SseStream;
  private readonly reload: ReloadViewer;

  constructor(viewer: Viewer, stream: SseStream, reload: ReloadViewer) {
    this.viewer = viewer;
    this.stream = stream;
    this.reload = reload;
  }

  handle(event: SseEvent): void {
    if (
      event.entity === SseEntity.enum.membership &&
      event.id === this.viewer.userId
    ) {
      void this.refresh(event);
      return;
    }
    if (canReceive(this.viewer, event)) {
      this.stream.send(event);
    }
  }

  private async refresh(event: SseEvent): Promise<void> {
    const viewer = await this.reload().catch(() => null);
    if (!viewer) {
      this.stream.close();
      return;
    }
    this.viewer = viewer;
    this.stream.send(event);
  }
}
