import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cachedDownloadUrls,
  URL_REFRESH_MARGIN_MS,
} from '@/shared/asset-url-cache';
import { HttpStatus } from '@/shared/api-client';
import { stubApi } from '@/shared/testing/stub-api';

const TARGET = { ws: 'acme', projectKey: 'ATLAS' };
const ASSET = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
/** presigned GET 유효 시간(api PRESIGN_TTL_SECONDS와 같다) */
const TTL_MS = 600_000;
const MINUTE_MS = 60_000;
const START = new Date('2026-12-16T09:00:00.000Z');

/** 주소 요청마다 새 주소를 준다. fail이 true인 동안은 찾지 못함(404) */
function stubDownloads(state = { fail: false }) {
  let issued = 0;
  const calls = stubApi(() => {
    issued += 1;
    if (state.fail) {
      return { status: HttpStatus.NotFound };
    }
    return {
      body: {
        url: `http://s3.test/image.png?v=${issued}`,
        expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
      },
    };
  });
  return calls;
}

/** 단위 테스트(node)에는 window가 없다. API 주소를 만드는 데 origin만 쓴다 */
const ORIGIN = 'http://localhost';

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: ORIGIN } });
  vi.useFakeTimers({ toFake: ['Date'] });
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
    const state = { fail: true };
    const calls = stubDownloads(state);
    const resolve = cachedDownloadUrls(TARGET);
    await expect(resolve(ASSET)).rejects.toThrow();
    state.fail = false;
    await expect(resolve(ASSET)).resolves.toContain('s3.test');
    expect(calls).toHaveLength(2);
  });
});
