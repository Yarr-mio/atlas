import type { SseEvent } from '@polaris/schema';
import { canReceive, type Viewer } from '@/events/audience.ts';
import type { SseStream } from '@/events/sse-stream.ts';
import {
  type ConnectionOwner,
  type Revocation,
  revokes,
} from '@/infra/realtime/index.ts';

/** 한 사람의 스트림: 연 때의 역할로 받는 사람 규칙을 거르고, 그 사람의 권한이 바뀌면 닫는다 */
export class EventConnection {
  private readonly viewer: Viewer;
  private readonly owner: ConnectionOwner;
  private readonly stream: SseStream;

  constructor(viewer: Viewer, sessionId: string, stream: SseStream) {
    this.viewer = viewer;
    this.owner = {
      workspaceId: viewer.workspaceId,
      userId: viewer.userId,
      sessionId,
    };
    this.stream = stream;
  }

  handle(event: SseEvent): void {
    if (canReceive(this.viewer, event)) {
      this.stream.send(event);
    }
  }

  /** 역할 변경도 닫는다. 다시 연결하면 새 역할로 연다 */
  revoke(revocation: Revocation): void {
    if (revokes(revocation, this.owner)) {
      this.stream.close();
    }
  }
}
