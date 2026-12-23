import type { Hocuspocus } from '@hocuspocus/server';
import { setTimeout as sleep } from 'node:timers/promises';

const RETRY_DELAY_MS = 200;

/**
 * 열린 연결이 없는 문서를 모두 내린다. 저장하지 못한 문서는 내리기 전에 다시 저장하므로, limitMs 동안 거듭 시도한다.
 * Hocuspocus는 저장에 실패한 문서를 메모리에 두고 스스로 다시 내리지 않는다. 끝내 남은 문서의 이름을 돌려준다
 */
export async function unloadDocuments(
  hocuspocus: Hocuspocus,
  limitMs: number,
): Promise<string[]> {
  const { documents } = hocuspocus;
  const endsAt = Date.now() + limitMs;

  async function unloadAll(): Promise<void> {
    for (;;) {
      await Promise.all(
        [...documents.values()].map((document) =>
          hocuspocus.unloadDocument(document),
        ),
      );
      if (documents.size === 0 || Date.now() >= endsAt) {
        return;
      }
      await sleep(RETRY_DELAY_MS);
    }
  }

  // 저장 한 번이 DB에서 멈춰도 제한 시간에는 끝낸다. ref: false라 먼저 끝나면 타이머가 프로세스를 붙잡지 않는다
  await Promise.race([unloadAll(), sleep(limitMs, undefined, { ref: false })]);
  return [...documents.keys()];
}
