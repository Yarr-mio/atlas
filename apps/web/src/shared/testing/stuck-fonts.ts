import { vi } from 'vitest';
import { cdp } from 'vitest/browser';
import { EXPORT_LIMIT_MS } from '@/shared/export/lib/export-limit';

/** 멈춘 요청을 기다리는 동안만 쓰는 짧은 한도(ms) */
const SHORT_LIMIT_MS = 500;

interface PausedRequest {
  readonly requestId: string;
  readonly request: { readonly url: string };
}

/** 내보내기 한도를 짧게 줄인다. 돌려준 함수를 부르면 원래대로 */
export function shortenExportLimit(): () => void {
  const original = globalThis.setTimeout.bind(globalThis);
  const spy = vi
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation((handler, delay, ...args: unknown[]) =>
      original(
        handler,
        delay === EXPORT_LIMIT_MS ? SHORT_LIMIT_MS : delay,
        ...args,
      ),
    );
  return () => spy.mockRestore();
}

/**
 * 내보내기 한도를 테스트가 쥔다. waiting은 아직 끝나지 않은 단계 수, expire는 그 단계들의 한도를 넘긴다.
 * 멈춘 단계만 넘겨서, 글꼴 읽기 · PNG 변환이 느려도 내보내기가 성공해야 하는 테스트에 쓴다
 */
export function holdExportLimits() {
  const original = globalThis.setTimeout.bind(globalThis);
  const clear = globalThis.clearTimeout.bind(globalThis);
  const waiting = new Map<unknown, () => void>();
  const setSpy = vi
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation((handler, delay, ...args: unknown[]) => {
      const timer = original(handler, delay, ...args);
      if (delay === EXPORT_LIMIT_MS) {
        waiting.set(timer, () => handler(...args));
      }
      return timer;
    });
  const clearSpy = vi
    .spyOn(globalThis, 'clearTimeout')
    .mockImplementation((timer) => {
      waiting.delete(timer);
      clear(timer);
    });
  return {
    waiting: () => waiting.size,
    expire: () => waiting.forEach((run) => run()),
    restore: () => {
      setSpy.mockRestore();
      clearSpy.mockRestore();
    },
  };
}

/**
 * 브라우저 네트워크 단에서 주소가 pattern(와일드카드 *)인 글꼴 요청에 응답하지 않는다.
 * recover 뒤에도 이미 멈춘 요청은 그대로 멈춰 있고 새 요청만 받아진다
 */
export async function stickFonts(pattern: string) {
  const session = cdp();
  const requested: string[] = [];
  let stuck = true;
  const onPaused = ({ requestId, request }: PausedRequest) => {
    requested.push(request.url);
    if (!stuck) {
      void session.send('Fetch.continueRequest', { requestId });
    }
  };
  session.on('Fetch.requestPaused', onPaused);
  await session.send('Fetch.enable', { patterns: [{ urlPattern: pattern }] });
  return {
    requested,
    recover: () => {
      stuck = false;
    },
    stop: async () => {
      session.off('Fetch.requestPaused', onPaused);
      await session.send('Fetch.disable');
    },
  };
}
