import {
  type afterUnloadDocumentPayload,
  type beforeUnloadDocumentPayload,
  Document,
  type onChangePayload,
  type onStoreDocumentPayload,
} from '@hocuspocus/server';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { collabHooks, type CollabServices } from '@/collab/collab-hooks.ts';
import type { CollabContext } from '@/modules/document/collab-context.ts';
import type { StoreResult } from '@/modules/document/document-store.service.ts';
import { ChangeAuthors } from '@/modules/history/change-authors.ts';

function setup() {
  const store = vi.fn<() => Promise<StoreResult>>();
  const authors = new ChangeAuthors();
  const services = {
    access: {},
    content: {},
    store: {
      store,
      noteAuthor: (documentId: string, userId: string) =>
        authors.add(documentId, userId),
      forgetAuthors: (documentId: string) => authors.take(documentId),
    },
  } as unknown as CollabServices;
  const hooks = collabHooks(services);
  const document = new Document(randomUUID());
  const lastContext: Partial<CollabContext> = {
    workspaceId: randomUUID(),
    projectId: randomUUID(),
    documentId: document.name,
    documentType: 'prd',
  };
  return {
    store,
    authors,
    document,
    save: () =>
      hooks.onStoreDocument?.({
        document,
        lastContext,
      } as onStoreDocumentPayload),
    unload: () =>
      hooks.beforeUnloadDocument?.({ document } as beforeUnloadDocumentPayload),
    afterUnload: () =>
      hooks.afterUnloadDocument?.({
        documentName: document.name,
      } as afterUnloadDocumentPayload),
    change: (context: object) =>
      hooks.onChange?.({
        documentName: document.name,
        context,
      } as onChangePayload),
  };
}

describe('collabHooks 저장 실패 (W03-05)', () => {
  it('저장이 끝내 실패한 문서는 내리기 전에 다시 저장하고, 또 실패하면 내리지 않는다', async () => {
    const { store, save, unload } = setup();
    store.mockRejectedValue(new Error('DB 장애'));
    await expect(save()).rejects.toThrow('DB 장애');
    await expect(unload()).rejects.toThrow('DB 장애');

    store.mockResolvedValue({ ok: true });
    await expect(unload()).resolves.toBeUndefined();
    expect(store).toHaveBeenCalledTimes(3);
    await unload();
    expect(store).toHaveBeenCalledTimes(3);
  });

  it('저장된 문서는 내릴 때 다시 저장하지 않는다', async () => {
    const { store, save, unload } = setup();
    store.mockResolvedValue({ ok: true });
    await save();
    await unload();
    expect(store).toHaveBeenCalledTimes(1);
  });

  it('사용자가 있는 변경만 작성자로 모은다', async () => {
    const { authors, document, change } = setup();
    const userId = randomUUID();
    await change({ userId });
    await change({});
    expect(authors.take(document.name)).toEqual([userId]);
  });

  it('검증에 실패해 저장하지 못한 작성자는 문서를 내리면 버린다', async () => {
    const { store, authors, document, change, save, afterUnload } = setup();
    store.mockResolvedValue({ ok: false, paths: ['meta'] });
    await change({ userId: randomUUID() });
    await save();
    await afterUnload();
    expect(authors.take(document.name)).toEqual([]);
  });
});
