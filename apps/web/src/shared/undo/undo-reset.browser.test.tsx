import { HocuspocusProvider } from '@hocuspocus/provider';
import { restoreState } from '@polaris/doc-model';
import { type CollabSignal, CollabSignalType } from '@polaris/schema';
import { useRef } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as Y from 'yjs';
import { useCollabDocument } from '@/shared/collab';
import { type UndoOrigin, useDocUndo } from '@/shared/undo';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { managerOf } from '@/shared/undo/undo-steps';

const TEXT = 'body';
const BEFORE = '처음';
const AFTER = '나중';
const REPLACED: CollabSignal = {
  type: CollabSignalType.enum.content_replaced,
};

interface Tab {
  doc: Y.Doc;
  origin: UndoOrigin;
}

/** 문서 화면 하나(탭): 협업 연결 + ⌘Z */
function DocTab({
  documentId,
  onOpen,
}: {
  documentId: string;
  onOpen: (tab: Tab) => void;
}) {
  const { doc, connection } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  const scope = useRef<HTMLDivElement>(null);
  const origin = useDocUndo(doc, scope);
  if (connection.synced) {
    onOpen({ doc, origin });
  }
  return <div ref={scope} />;
}

/** API 서버 자리: 문서에 직접 쓰고 신호를 보낸다 */
function serverConnection(documentId: string) {
  const doc = new Y.Doc();
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: documentId,
    document: doc,
  });
  return { doc, provider };
}

const textOf = (doc: Y.Doc) => doc.getText(TEXT).toJSON();

/**
 * 두 탭이 연 문서: 서버가 "처음"을 쓰고 그때를 버전으로 잡는다. 그 뒤 편집 탭이 "처음"을 지우고 "나중"을 쓰고,
 * 서버가 버전으로 되돌린다(API 복원과 같은 restoreState)
 */
async function restoredAfterEdit() {
  const documentId = crypto.randomUUID();
  const server = serverConnection(documentId);
  const tabs: { editor?: Tab; other?: Tab } = {};
  await render(
    <>
      <DocTab documentId={documentId} onOpen={(tab) => (tabs.editor = tab)} />
      <DocTab documentId={documentId} onOpen={(tab) => (tabs.other = tab)} />
    </>,
  );
  await expect.poll(() => tabs.editor && tabs.other).toBeTruthy();
  const editor = tabs.editor!;
  const other = tabs.other!;
  server.doc.getText(TEXT).insert(0, BEFORE);
  await expect.poll(() => textOf(editor.doc)).toBe(BEFORE);
  const version = Y.encodeStateAsUpdate(server.doc);

  editor.doc.transact(() => {
    const text = editor.doc.getText(TEXT);
    text.delete(0, BEFORE.length);
    text.insert(0, AFTER);
  }, editor.origin);
  await expect.poll(() => textOf(server.doc)).toBe(AFTER);

  restoreState(server.doc, version);
  await expect.poll(() => textOf(editor.doc)).toBe(BEFORE);
  await expect.poll(() => textOf(other.doc)).toBe(BEFORE);
  return { server, editor, other };
}

describe('버전 복원 뒤 ⌘Z (W09-04 · L1 스택 비우기)', () => {
  it('서버가 내용을 갈아 끼웠다고 알리면 두 탭 모두 ⌘Z로 복원 전 내용이 돌아오지 않는다', async () => {
    const { server, editor, other } = await restoredAfterEdit();

    expect(managerOf(editor.origin)?.undoStack).not.toHaveLength(0);
    server.provider.sendStateless(JSON.stringify(REPLACED));
    await expect.poll(() => managerOf(editor.origin)?.undoStack.length).toBe(0);
    await userEvent.keyboard(UNDO_KEYS);
    await userEvent.keyboard(UNDO_KEYS);

    expect(textOf(editor.doc)).toBe(BEFORE);
    expect(textOf(other.doc)).toBe(BEFORE);
    server.provider.destroy();
  });

  it('알림이 없으면 ⌘Z가 복원 전 편집을 되살려 내용이 어긋난다(비우는 까닭)', async () => {
    const { server, editor } = await restoredAfterEdit();

    await userEvent.keyboard(UNDO_KEYS);

    await expect.poll(() => textOf(editor.doc)).not.toBe(BEFORE);
    server.provider.destroy();
  });
});
