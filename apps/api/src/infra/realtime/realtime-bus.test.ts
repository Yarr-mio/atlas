import { SseEntity, SseOp } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/realtime-bus.ts';

const WORKSPACE = 'w1';
const CHANGE = {
  entity: SseEntity.enum.workspace,
  op: SseOp.enum.updated,
  id: WORKSPACE,
};

// 리뷰(2026-12-17): 구독 끊기를 두 번 불러 새 구독까지 지우던 버그의 회귀 테스트
describe('RealtimeBus', () => {
  it('끊기를 두 번 불러도 그 뒤에 생긴 구독은 남는다', () => {
    const bus = new RealtimeBus();
    const unsubscribe = bus.subscribe(WORKSPACE, vi.fn());
    unsubscribe();
    const later = vi.fn();
    bus.subscribe(WORKSPACE, later);
    unsubscribe();
    bus.publish(WORKSPACE, CHANGE);
    expect(later).toHaveBeenCalledOnce();
  });
});
