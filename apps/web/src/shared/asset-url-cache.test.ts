import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cachedDownloadUrls,
  URL_REFRESH_MARGIN_MS,
} from '@/shared/asset-url-cache';
import { HttpStatus } from '@/shared/api-client';
import { DOWNLOAD_TTL_SECONDS } from '@/shared/testing/fake-assets';
import { stubApi } from '@/shared/testing/stub-api';

const TARGET = { ws: 'acme', projectKey: 'ATLAS' };
const ASSET = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const MS_PER_SECOND = 1000;
const TTL_MS = DOWNLOAD_TTL_SECONDS * MS_PER_SECOND;
const MINUTE_MS = 60_000;
const CLOCK_SKEW_MS = 2 * MINUTE_MS;
const START = new Date('2026-12-16T09:00:00.000Z');

/**
 * 주소 요청마다 새 주소를 준다. fail이 true인 동안은 찾지 못함(404).
 * expiresAt은 서버 시계(PC 시계 - skewMs)로 만든다
 */
function stubDownloads(state = { fail: false, skewMs: 0 }) {
  let issued = 0;
  const calls = stubApi(() => {
    issued += 1;
    if (state.fail) {
      return { status: HttpStatus.NotFound };
    }
    return {
      body: {
        url: `http://s3.test/image.png?v=${issued}`,
        expiresAt: new Date(Date.now() - state.skewMs + TTL_MS).toISOString(),
        expiresIn: DOWNLOAD_TTL_SECONDS,
      },
    };
  });
  return calls;
}

/** 단위 테스트(node)에는 window가 없다. API 주소를 만드는 데 origin만 쓴다 */
const ORIGIN = 'http://localhost';

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: ORIGIN } });
  vi.useFakeTimers({ toFake: ['Date', 'performance'] });
  vi.setSystemTime(START);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('이미지 주소 캐시 (presigned GET 만료)', () => {
  it('만료 전에는 받은 주소를 다시 쓰고, 만료가 가까워지면 새 주소를 받는다', async () => {
    const calls = stubDownloads();
    const resolve = cachedDownloadUrls(TARGET);
    const first = await resolve(ASSET);
    vi.advanceTimersByTime(MINUTE_MS);
    expect(await resolve(ASSET)).toBe(first);
    expect(calls).toHaveLength(1);

    vi.advanceTimersByTime(TTL_MS);
    const renewed = await resolve(ASSET);
    expect(renewed).not.toBe(first);
    expect(calls).toHaveLength(2);
  });

  it('만료 여유 시간 직전까지는 같은 주소, 그 뒤에는 새 주소', async () => {
    const calls = stubDownloads();
    const resolve = cachedDownloadUrls(TARGET);
    const first = await resolve(ASSET);
    vi.advanceTimersByTime(TTL_MS - URL_REFRESH_MARGIN_MS - 1);
    expect(await resolve(ASSET)).toBe(first);
    vi.advanceTimersByTime(1);
    expect(await resolve(ASSET)).not.toBe(first);
    expect(calls).toHaveLength(2);
  });

  it('동시에 부르면 요청 하나를 함께 기다린다', async () => {
    const calls = stubDownloads();
    const resolve = cachedDownloadUrls(TARGET);
    const [a, b] = await Promise.all([resolve(ASSET), resolve(ASSET)]);
    expect(a).toBe(b);
    expect(calls).toHaveLength(1);
  });

  it('실패한 요청은 남기지 않고 다음에 다시 받는다', async () => {
    const state = { fail: true, skewMs: 0 };
    const calls = stubDownloads(state);
    const resolve = cachedDownloadUrls(TARGET);
    await expect(resolve(ASSET)).rejects.toThrow();
    state.fail = false;
    await expect(resolve(ASSET)).resolves.toContain('s3.test');
    expect(calls).toHaveLength(2);
  });

  it.each([
    ['2분 늦어도', -CLOCK_SKEW_MS],
    ['2분 빨라도', CLOCK_SKEW_MS],
  ])(
    'PC 시계가 %s 받은 순간부터 남은 시간으로 제때 새 주소를 받는다',
    async (_, skewMs) => {
      vi.setSystemTime(START.getTime() + skewMs);
      const calls = stubDownloads({ fail: false, skewMs });
      const resolve = cachedDownloadUrls(TARGET);
      const first = await resolve(ASSET);
      vi.advanceTimersByTime(TTL_MS - URL_REFRESH_MARGIN_MS - 1);
      expect(await resolve(ASSET)).toBe(first);
      expect(calls).toHaveLength(1);
      vi.advanceTimersByTime(1);
      expect(await resolve(ASSET)).not.toBe(first);
      expect(calls).toHaveLength(2);
    },
  );
});
