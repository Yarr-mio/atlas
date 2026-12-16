import { Injectable } from '@nestjs/common';
import type { Revocation } from '@/infra/realtime/revocation.ts';

export type RevocationListener = (revocation: Revocation) => void;

/**
 * 멤버 제거 · 역할 변경 · 세션 끊기를 협업 · SSE 연결에 알리는 인메모리 발행.
 * 서비스는 쓰기가 커밋된 뒤에 revoke를 부른다
 */
@Injectable()
export class RevocationBus {
  private readonly listeners = new Set<RevocationListener>();

  revoke(revocation: Revocation): void {
    for (const listener of [...this.listeners]) {
      listener(revocation);
    }
  }

  /** 돌려준 함수를 부르면 구독을 끊는다 */
  subscribe(listener: RevocationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
