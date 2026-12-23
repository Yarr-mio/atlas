import type { Document, Hocuspocus } from '@hocuspocus/server';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vitest';
import { unloadDocuments } from '@/collab/unload-documents.ts';

const LIMIT_MS = 500;
/** 다시 시도하는 간격보다 길게 */
const AFTER_LIMIT_MS = 300;
const STALLED = 'stalled';
const RECOVERED = 'recovered';

/** 이름마다 내리기를 흉내 낸다. true를 돌려주면 내려간 것이다 */
function fakeHocuspocus(unload: Record<string, () => Promise<boolean>>) {
  const documents = new Map(
    Object.keys(unload).map((name) => [name, { name } as Document]),
  );
  return {
    documents,
    unloadDocument: vi.fn(async ({ name }: Document) => {
      if (await unload[name]?.()) {
        documents.delete(name);
      }
    }),
  } satisfies Pick<Hocuspocus, 'documents' | 'unloadDocument'>;
}

describe('종료 때 문서 내리기 (W12-10)', () => {
  it('한 문서의 저장이 멈춰도 다른 문서는 다시 시도해 내린다', async () => {
    const recovered = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    const hocuspocus = fakeHocuspocus({
      [STALLED]: () => new Promise(() => undefined),
      [RECOVERED]: recovered,
    });
    await expect(unloadDocuments(hocuspocus, LIMIT_MS)).resolves.toEqual([
      STALLED,
    ]);
  });

  it('제한 시간이 지나면 저장을 새로 시작하지 않는다', async () => {
    const hocuspocus = fakeHocuspocus({
      [STALLED]: () => Promise.resolve(false),
    });
    await unloadDocuments(hocuspocus, LIMIT_MS);
    const tried = hocuspocus.unloadDocument.mock.calls.length;
    await sleep(AFTER_LIMIT_MS);
    expect(hocuspocus.unloadDocument).toHaveBeenCalledTimes(tried);
  });
});
