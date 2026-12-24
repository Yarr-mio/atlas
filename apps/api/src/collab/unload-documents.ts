import type { Document, Hocuspocus } from '@hocuspocus/server';
import { setTimeout as sleep } from 'node:timers/promises';

const RETRY_DELAY_MS = 200;

/**
 * 열린 연결이 없는 문서를 모두 내린다. 저장하지 못한 문서는 내리기 전에 다시 저장하므로, limitMs 동안 거듭 시도한다.
 * Hocuspocus는 저장에 실패한 문서를 메모리에 두고 스스로 다시 내리지 않는다. 끝내 남은 문서의 이름을 돌려준다
 */
export async function unloadDocuments(
  hocuspocus: Pick<Hocuspocus, 'documents' | 'unloadDocument'>,
  limitMs: number,
): Promise<string[]> {
  const { documents } = hocuspocus;
  const endsAt = Date.now() + limitMs;

  /** 문서마다 따로 시도해, 저장이 멈춘 문서가 다른 문서의 다시 시도를 막지 않는다 */
  async function unload(document: Document): Promise<void> {
    while (Date.now() < endsAt) {
      await hocuspocus.unloadDocument(document);
      if (documents.get(document.name) !== document) {
        return;
      }
      await sleep(RETRY_DELAY_MS);
    }
  }

  // 저장 한 번이 DB에서 멈춰도 제한 시간에는 끝낸다. ref: false라 먼저 끝나면 타이머가 프로세스를 붙잡지 않는다
  await Promise.race([
    Promise.all([...documents.values()].map(unload)),
    sleep(limitMs, undefined, { ref: false }),
  ]);
  return [...documents.keys()];
}
