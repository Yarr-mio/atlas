import { Injectable } from '@nestjs/common';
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
  private readonly listeners = new Map<string, Set<SseListener>>();

  publish(workspaceId: string, ...changes: Change[]): void {
    const at = new Date().toISOString();
    const listeners = [...(this.listeners.get(workspaceId) ?? [])];
    for (const change of changes) {
      const event: SseEvent = { ...change, workspaceId, at };
      for (const listener of listeners) {
        listener(event);
      }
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
