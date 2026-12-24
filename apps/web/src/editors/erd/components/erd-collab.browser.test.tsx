import { fixedDocDependents, selectErd } from '@polaris/doc-model';
import { useEffect, useRef } from 'react';
import { describe, expect, inject, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { FixedPanelSlot } from '@/editors/canvas/testing/panel-layout';
import { ErdEditor } from '@/editors/erd';
import { seedErd } from '@/editors/erd/testing/erd-seed';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';
import { REDO_KEYS, UNDO_KEYS } from '@/shared/testing/keys';
import { useViewport } from '@/shared/testing/viewport';

const BOX = { width: 1240, height: 640 };
const PANEL_WIDTH = 320;

interface CollabErdProps {
  label: string;
  documentId: string;
  onSynced: (doc: Y.Doc) => void;
}

function CollabErd({ label, documentId, onSynced }: CollabErdProps) {
  const { doc, connection } = useCollabDocument(
    documentId,
    inject('collabUrl'),
  );
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, scope, fixedDocDependents);
  const { synced } = connection;
  useEffect(() => {
    if (synced) {
      onSynced(doc);
    }
  }, [synced, doc, onSynced]);
  return (
    <div ref={scope} data-testid={label} style={{ ...BOX, display: 'flex' }}>
      <FixedPanelSlot width={PANEL_WIDTH}>
        <ErdEditor doc={doc} undoOrigin={undoOrigin} focusItemId={null} />
      </FixedPanelSlot>
    </div>
  );
}

/** 같은 문서를 연 두 사람 */
async function openTwo() {
  const documentId = crypto.randomUUID();
  const docs: { a?: Y.Doc; b?: Y.Doc } = {};
  const screen = await render(
    <>
      <CollabErd
        label="a"
        documentId={documentId}
        onSynced={(doc) => (docs.a = doc)}
      />
      <CollabErd
        label="b"
        documentId={documentId}
        onSynced={(doc) => (docs.b = doc)}
      />
    </>,
  );
  await vi.waitFor(() => expect(docs.a && docs.b).toBeTruthy());
  seedErd(docs.a!);
  const a = screen.getByTestId('a');
  const b = screen.getByTestId('b');
  await expect.element(b.getByText('테이블 3 · 관계 2')).toBeVisible();

  await b.getByRole('button', { name: '맞춤' }).click();
  return { screen, docs, a, b };
}

describe('ERD 동시 편집', () => {
  useViewport({ width: 1280, height: 1320 });

  it('한쪽에서 고친 것이 다른 쪽에 보이고, ⌘Z는 내 변경만 되돌린다', async () => {
    const { screen, docs, a, b } = await openTwo();

    await a.getByText('email').dblClick();
    await userEvent.keyboard('mail{Enter}');
    await expect.element(b.getByText('mail', { exact: true })).toBeVisible();

    await b
      .getByRole('button', { name: 'posting 테이블 메뉴', exact: true })
      .click();
    await screen.getByRole('menuitem', { name: '테이블 삭제' }).click();
    await expect.element(a.getByText('테이블 2 · 관계 1')).toBeVisible();

    await a.getByText('mail', { exact: true }).click();
    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(b.getByText('email')).toBeVisible();
    expect(selectErd(docs.b!).tables).toHaveLength(2);
  });

  it('지운 테이블을 ⌘Z로 되살린 뒤 팀원이 고쳤으면 ⌘⇧Z로 다시 지우지 않는다', async () => {
    const { screen, docs, a, b } = await openTwo();
    await a.getByRole('button', { name: '맞춤' }).click();
    await a
      .getByRole('button', { name: 'posting 테이블 메뉴', exact: true })
      .click();
    await screen.getByRole('menuitem', { name: '테이블 삭제' }).click();
    await expect.element(b.getByText('테이블 2 · 관계 1')).toBeVisible();
    await a.getByText('email').click();
    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(b.getByText('테이블 3 · 관계 2')).toBeVisible();

    await b.getByText('company').dblClick();
    await userEvent.keyboard('employer{Enter}');
    await expect.element(a.getByText('employer')).toBeVisible();

    await a.getByText('email').click();
    await userEvent.keyboard(REDO_KEYS);
    await userEvent.keyboard(UNDO_KEYS);
    await userEvent.keyboard(REDO_KEYS);
    await a.getByText('email').dblClick();
    await userEvent.keyboard('mail{Enter}');
    await expect.element(b.getByText('mail', { exact: true })).toBeVisible();
    await expect.element(b.getByText('employer')).toBeVisible();
    await expect.element(a.getByText('테이블 3 · 관계 2')).toBeVisible();
    expect(selectErd(docs.b!).tables).toHaveLength(3);
  });
});
