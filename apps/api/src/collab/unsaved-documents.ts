import type { Document } from '@hocuspocus/server';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type { StoreResult } from '@/modules/document/document-store.service.ts';

interface DocumentStore<Target> {
  store(target: Target, document: Document): Promise<StoreResult>;
}

/**
 * 다시 시도까지 끝내 저장하지 못한 문서를 기억한다. 그런 문서는 내리기 전에 한 번 더 저장하고,
 * 또 실패하면 던져서 메모리에 둔다(Hocuspocus는 beforeUnloadDocument가 던지면 내리지 않는다)
 */
export function unsavedDocuments<Target = StoreTarget>(
  store: DocumentStore<Target>,
) {
  const unsaved = new Map<string, Target>();

  async function save(
    target: Target,
    document: Document,
  ): Promise<StoreResult> {
    try {
      const result = await store.store(target, document);
      unsaved.delete(document.name);
      return result;
    } catch (error) {
      unsaved.set(document.name, target);
      throw error;
    }
  }

  /** 다시 시도하는 사이 끝난 다른 저장을 옛 내용으로 덮지 않게 저장 잠금 안에서 저장한다 */
  async function saveBeforeUnload(document: Document): Promise<void> {
    if (!unsaved.has(document.name)) {
      return;
    }
    await document.saveMutex.runExclusive(async () => {
      // 잠금을 기다리는 사이 다른 저장이 끝났으면 남은 것이 없다
      const target = unsaved.get(document.name);
      if (target) {
        await save(target, document);
      }
    });
  }

  return { save, saveBeforeUnload };
}
