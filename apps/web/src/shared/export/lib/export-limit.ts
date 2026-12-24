/**
 * 내보내기 한 단계(글꼴 · 이미지 받기, 그림 담기, PNG 변환)를 기다리는 한도(ms).
 * 브라우저의 PNG 변환이 가끔 6.7초 걸리고, 느린 망에서는 글꼴 파일 약 130개(4MB)를 받는 데 20초쯤 걸려 넉넉히 둔다
 */
export const EXPORT_LIMIT_MS = 30_000;

/** work를 한도까지만 기다린다. 넘으면 던지고 signal로 받던 요청을 끊는다. 늦게 끝난 결과는 버려진다 */
export async function withinExportLimit<T>(
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: number | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      const reason = new Error('내보내기 한도 시간을 넘겼다');
      reject(reason);
      controller.abort(reason);
    }, EXPORT_LIMIT_MS);
  });
  try {
    return await Promise.race([work(controller.signal), expired]);
  } finally {
    window.clearTimeout(timer);
  }
}
