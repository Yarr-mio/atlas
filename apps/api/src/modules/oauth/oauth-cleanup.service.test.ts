import { describe, expect, it, vi } from 'vitest';
import { OAuthCleanup } from '@/modules/oauth/oauth-cleanup.service.ts';
import type { OAuthExpiry } from '@/modules/oauth/oauth-expiry.service.ts';

const cleanupWith = (purgeExpired: () => Promise<unknown>) =>
  new OAuthCleanup({ purgeExpired } as unknown as OAuthExpiry);

describe('OAuthCleanup', () => {
  it('앞선 정리가 끝나기 전에는 다음 정리를 시작하지 않는다', async () => {
    let finish = (): void => undefined;
    const purgeExpired = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const cleanup = cleanupWith(purgeExpired);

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

  it('한 번 실패해도 다음 차례에 다시 정리한다', async () => {
    const purgeExpired = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValueOnce(new Error('DB 연결 끊김'))
      .mockResolvedValue({});
    const cleanup = cleanupWith(purgeExpired);

    await expect(cleanup.run()).resolves.toBeUndefined();
    await cleanup.run();
    expect(purgeExpired).toHaveBeenCalledTimes(2);
  });
});
