import { describe, expect, it, vi } from 'vitest';
import { TrashCleanup } from '@/modules/trash/trash-cleanup.service.ts';
import type { TrashExpiry } from '@/modules/trash/trash-expiry.service.ts';

describe('TrashCleanup', () => {
  it('앞선 정리가 끝나기 전에는 다음 정리를 시작하지 않는다', async () => {
    let finish = (): void => undefined;
    const purgeExpired = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const cleanup = new TrashCleanup({
      purgeExpired,
    } as unknown as TrashExpiry);

    const first = cleanup.run();
    await cleanup.run();
    expect(purgeExpired).toHaveBeenCalledOnce();

    finish();
    await first;
    const next = cleanup.run();
    expect(purgeExpired).toHaveBeenCalledTimes(2);
    finish();
    await next;
  });
});
