import { insertItem, selectItem, updateItem } from '@polaris/doc-model';
import { useRef } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { useCollabDocument } from '@/shared/collab';
import { type UndoOrigin, useDocUndo } from '@/shared/undo';
import { UNDO_KEYS } from '@/shared/testing/keys';

interface Opened {
  doc: Y.Doc;
  origin?: UndoOrigin;
}

function Teammate({
  documentId,
  onOpen,
}: {
  documentId: string;
  onOpen: (opened: Opened) => void;
}) {
  const { doc, connection } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  if (connection.synced) {
    onOpen({ doc });
  }
  return null;
}

function Me({
  documentId,
  onOpen,
}: {
  documentId: string;
  onOpen: (opened: Opened) => void;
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
  return (
    <div ref={scope}>
      <input aria-label="문서 칸" />
    </div>
  );
}

async function openPair() {
  const documentId = crypto.randomUUID();
  const opened: { me?: Opened; teammate?: Opened } = {};
  const screen = await render(
    <>
      <Me documentId={documentId} onOpen={(value) => (opened.me = value)} />
      <Teammate
        documentId={documentId}
        onOpen={(value) => (opened.teammate = value)}
      />
      <input aria-label="문서 밖 검색" />
    </>,
  );
  await expect.poll(() => opened.me && opened.teammate).toBeTruthy();
  const me = opened.me!;
  const teammate = opened.teammate!;
  return { screen, me: { doc: me.doc, origin: me.origin! }, teammate };
}

const fieldsOf = (doc: Y.Doc, id: string) => selectItem(doc, id)?.fields;

describe('useDocUndo (C-10)', () => {
  it('⌘Z는 내 변경만 되돌리고, 팀원이 그 뒤 고친 칸과 항목은 건너뛴다', async () => {
    const { me, teammate } = await openPair();
    insertItem(teammate.doc, { id: 'shared', fields: { title: '처음' } });
    await expect.poll(() => fieldsOf(me.doc, 'shared')).toBeDefined();

    updateItem(me.doc, 'shared', { title: '나', note: '내 메모' }, me.origin);
    insertItem(me.doc, { id: 'mine', fields: { title: '내 항목' } }, me.origin);
    await expect.poll(() => fieldsOf(teammate.doc, 'mine')).toBeDefined();
    await expect.poll(() => fieldsOf(teammate.doc, 'shared')?.title).toBe('나');

    updateItem(teammate.doc, 'shared', { title: '팀원' });
    updateItem(teammate.doc, 'mine', { body: '팀원 글' });
    await expect.poll(() => fieldsOf(me.doc, 'mine')?.body).toBe('팀원 글');
    await expect.poll(() => fieldsOf(me.doc, 'shared')?.title).toBe('팀원');

    await userEvent.keyboard(UNDO_KEYS);

    const afterUndo = {
      shared: { title: '팀원' },
      mine: { title: '내 항목', body: '팀원 글' },
    };
    await expect
      .poll(() => fieldsOf(me.doc, 'shared'))
      .toEqual(afterUndo.shared);
    expect(fieldsOf(me.doc, 'mine')).toEqual(afterUndo.mine);
    await expect
      .poll(() => fieldsOf(teammate.doc, 'shared'))
      .toEqual(afterUndo.shared);

    await userEvent.keyboard('{Meta>}{Shift>}z{/Shift}{/Meta}');
    await expect.poll(() => fieldsOf(me.doc, 'shared')?.note).toBe('내 메모');
  });

  it('문서 칸 안에서는 되돌리고, 문서 밖 입력칸에서는 브라우저 기본 동작에 맡긴다', async () => {
    const { screen, me } = await openPair();
    insertItem(me.doc, { id: 'a', fields: { title: '나' } }, me.origin);

    await screen.getByRole('textbox', { name: '문서 밖 검색' }).click();
    await userEvent.keyboard(UNDO_KEYS);
    expect(fieldsOf(me.doc, 'a')).toBeDefined();

    await screen.getByRole('textbox', { name: '문서 칸' }).click();
    await userEvent.keyboard(UNDO_KEYS);
    expect(fieldsOf(me.doc, 'a')).toBeUndefined();
  });
});
