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
