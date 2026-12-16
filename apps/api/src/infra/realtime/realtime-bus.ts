import { Injectable, Logger } from '@nestjs/common';
import type { SseEntity, SseEvent, SseOp } from '@polaris/schema';

/** 바뀐 대상 하나. 팀 id와 시각은 발행할 때 붙는다 */
export interface Change {
  entity: SseEntity;
  op: SseOp;
  id: string;
  projectId?: string;
  docId?: string;
}

export type SseListener = (event: SseEvent) => void;

/**
 * 팀 단위 인메모리 발행 (ST-5). 서버를 늘릴 때 Redis로 바꾼다.
 * 서비스는 트랜잭션이 커밋된 뒤에 publish를 부른다(ST-11)
 */
@Injectable()
export class RealtimeBus {
  private readonly logger = new Logger(RealtimeBus.name);
  private readonly listeners = new Map<string, Set<SseListener>>();

  publish(workspaceId: string, ...changes: Change[]): void {
    const at = new Date().toISOString();
    const listeners = [...(this.listeners.get(workspaceId) ?? [])];
    for (const change of changes) {
      const event: SseEvent = { ...change, workspaceId, at };
      for (const listener of listeners) {
        this.deliver(listener, event);
      }
    }
  }

  /** 리스너 하나가 던져도 나머지에는 전달한다. 로그에는 무엇이 바뀌었는지만 남긴다(L-2) */
  private deliver(listener: SseListener, event: SseEvent): void {
    try {
      listener(event);
    } catch (error) {
      this.logger.error(
        {
          errorName: error instanceof Error ? error.name : typeof error,
          workspaceId: event.workspaceId,
          entity: event.entity,
          op: event.op,
        },
        '실시간 이벤트 전달 실패',
      );
    }
  }

  /** 돌려준 함수를 부르면 구독을 끊는다 */
  subscribe(workspaceId: string, listener: SseListener): () => void {
    const set = this.listeners.get(workspaceId) ?? new Set<SseListener>();
    set.add(listener);
    this.listeners.set(workspaceId, set);
    return () => {
      set.delete(listener);
      if (set.size === 0 && this.listeners.get(workspaceId) === set) {
        this.listeners.delete(workspaceId);
      }
    };
  }
}
