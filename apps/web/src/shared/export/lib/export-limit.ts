/**
 * 내보내기에서 받는 단계(글꼴 · 이미지)가 응답 없이 기다리는 한도(ms). 무엇이든 받으면 다시 센다.
 * 그리기 · PNG 변환은 큰 문서에서 30초를 넘기도 해서 한도를 두지 않는다
 */
export const EXPORT_LIMIT_MS = 30_000;

/** 받는 일에 넘기는 것 */
export interface Receiving {
  /** 한도를 넘기면 끊긴다 */
  readonly signal: AbortSignal;
  /** 응답이 왔다고 알려 한도를 다시 센다 */
  readonly progress: () => void;
}

/** 응답이 오는 동안 work를 기다린다. 한도 동안 아무것도 오지 않으면 던지고 받던 요청을 끊는다 */
export async function whileReceiving<T>(
  work: (receiving: Receiving) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const { signal } = controller;
  let timer: number | undefined;
  const expired = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason as Error));
  });
  let done = false;
  const progress = () => {
    window.clearTimeout(timer);
    if (done) {
      return;
    }
    timer = window.setTimeout(
      () => controller.abort(new Error('내보낼 파일의 응답이 오지 않는다')),
      EXPORT_LIMIT_MS,
    );
  };
  progress();
  try {
    return await Promise.race([work({ signal, progress }), expired]);
  } finally {
    done = true;
    window.clearTimeout(timer);
  }
}

/** 주소의 파일을 받는다. 조각이 올 때마다 응답이 왔다고 알린다. 못 받으면 던진다 */
export async function receiveFile(
  url: string,
  { signal, progress }: Receiving,
): Promise<Blob> {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) {
    throw new Error(`파일을 받지 못했다: ${response.status}`);
  }
  progress();
  const watched = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        progress();
        controller.enqueue(chunk);
      },
    }),
  );
  return new Response(watched, { headers: response.headers }).blob();
}
