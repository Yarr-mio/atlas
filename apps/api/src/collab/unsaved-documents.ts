import type { Document } from '@hocuspocus/server';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import type {
  DocumentStoreService,
  StoreResult,
} from '@/modules/document/document-store.service.ts';

/**
 * 다시 시도까지 끝내 저장하지 못한 문서를 기억한다. 그런 문서는 내리기 전에 한 번 더 저장하고,
 * 또 실패하면 던져서 메모리에 둔다(Hocuspocus는 beforeUnloadDocument가 던지면 내리지 않는다)
 */
export function unsavedDocuments(store: DocumentStoreService) {
  const unsaved = new Map<string, StoreTarget>();

  async function save(
    target: StoreTarget,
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

  async function saveBeforeUnload(document: Document): Promise<void> {
    const target = unsaved.get(document.name);
    if (target) {
      await save(target, document);
    }
  }

  return { save, saveBeforeUnload };
}
