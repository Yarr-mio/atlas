import { Logger } from '@nestjs/common';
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

  it('리스너 하나가 던져도 나머지 리스너는 이벤트를 받는다', () => {
    const logged = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const bus = new RealtimeBus();
    const before = vi.fn();
    const after = vi.fn();
    bus.subscribe(WORKSPACE, before);
    bus.subscribe(WORKSPACE, () => {
      throw new Error('연결이 닫힘');
    });
    bus.subscribe(WORKSPACE, after);
    bus.publish(WORKSPACE, CHANGE, CHANGE);
    expect(before).toHaveBeenCalledTimes(2);
    expect(after).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(logged.mock.calls)).not.toContain('연결이 닫힘');
    logged.mockRestore();
  });
});
