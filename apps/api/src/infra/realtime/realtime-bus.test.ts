import { SseEntity, SseOp } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/realtime-bus.ts';

const WORKSPACE = 'w1';
const CHANGE = {
  entity: SseEntity.enum.workspace,
  op: SseOp.enum.updated,
  id: WORKSPACE,
};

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
