import { addPolicyTable, selectPolicyTable } from '@polaris/doc-model';
import { useEffect, useRef } from 'react';
import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { PolicyEditor } from '@/editors/policy';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1280, height: 1200 };
const BOX = { width: 1200, height: 560 };

function CollabEditor({
  label,
  documentId,
  onSynced,
}: {
  label: string;
  documentId: string;
  onSynced: (doc: Y.Doc) => void;
}) {
  const collab = useCollabDocument(documentId, inject('collabUrl'));
  const scope = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(collab.doc, scope);
  const { synced } = collab.connection;
  useEffect(() => {
    if (synced) {
      onSynced(collab.doc);
    }
  }, [synced, collab.doc, onSynced]);
  return (
    <div ref={scope} data-testid={label} style={BOX}>
      <PolicyEditor doc={collab.doc} undoOrigin={undoOrigin} />
    </div>
  );
}

describe('정책 정의표 동시 편집', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('두 provider: 한쪽에서 만든 표 · 고친 셀이 다른 쪽에 보인다', async () => {
    const documentId = crypto.randomUUID();
    const docs: { a?: Y.Doc; b?: Y.Doc } = {};
    const screen = await render(
      <>
        <CollabEditor
          label="a"
          documentId={documentId}
          onSynced={(doc) => (docs.a = doc)}
        />
        <CollabEditor
          label="b"
          documentId={documentId}
          onSynced={(doc) => (docs.b = doc)}
        />
      </>,
    );
    await vi.waitFor(() => expect(docs.a && docs.b).toBeTruthy());
    const { tableId } = addPolicyTable(docs.a!, {
      title: '회원',
      at: { x: 0, y: 0 },
    });
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    await expect
      .element(b.getByRole('grid', { name: '회원 표' }))
      .toBeVisible();

    await a.getByRole('gridcell', { name: '1행 정책명' }).click();
    await a.getByRole('textbox', { name: '1행 정책명' }).fill('가입 조건');
    await userEvent.keyboard('{Escape}');

    await expect
      .element(b.getByRole('gridcell', { name: '1행 정책명' }))
      .toHaveTextContent('가입 조건');
    const name = selectPolicyTable(docs.b!, tableId)!.columns[1]!;
    expect(selectPolicyTable(docs.b!, tableId)!.rows[0]!.cells[name.id]).toBe(
      '가입 조건',
    );
  });
});
