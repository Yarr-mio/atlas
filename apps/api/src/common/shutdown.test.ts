import { type INestApplication, ShutdownSignal } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shutDownOnSignals } from '@/common/shutdown.ts';

const LIMIT_MS = 8_000;

/** 종료를 시작한 것처럼 SIGTERM에 건 처리를 부른다(테스트 프로세스에 실제 신호를 보내지 않는다) */
function receiveSigterm(): void {
  const once = vi.spyOn(process, 'once').mockReturnThis();
  const app = { enableShutdownHooks: vi.fn() };
  shutDownOnSignals(app as unknown as INestApplication);
  const [, onSignal] =
    once.mock.calls.find(([signal]) => signal === ShutdownSignal.SIGTERM) ?? [];
  onSignal?.();
}

describe('종료 제한 시간 (W12-10)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('모듈 종료가 끝나지 않아도 제한 시간에 프로세스를 끝낸다', () => {
    const exit = vi.spyOn(process, 'exit').mockReturnValue(undefined as never);
    receiveSigterm();
    vi.advanceTimersByTime(LIMIT_MS - 1);
    expect(exit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledWith(1);
  });
});
