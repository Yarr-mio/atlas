import { seedIa, selectIaNodes } from '@polaris/doc-model';
import { useEffect, useRef, useState } from 'react';
import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { IaEditor } from '@/editors/ia';
import { useCollabDocument } from '@/shared/collab';
import { RightPanelSlotProvider } from '@/shared/right-panel';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1280, height: 1200 };
const BOX = { width: 1200, height: 560 };
const PANEL_WIDTH = 320;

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
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const { synced } = collab.connection;
  useEffect(() => {
    if (synced) {
      onSynced(collab.doc);
    }
  }, [synced, collab.doc, onSynced]);
  return (
    <div ref={scope} data-testid={label} style={{ ...BOX, display: 'flex' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <RightPanelSlotProvider value={slot}>
          <IaEditor doc={collab.doc} undoOrigin={undoOrigin} />
        </RightPanelSlotProvider>
      </div>
      <div ref={setSlot} style={{ width: PANEL_WIDTH }} />
    </div>
  );
}

describe('IA 동시 편집', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('두 provider: 한쪽에서 만든 항목이 다른 쪽에 보이고, 연 패널 값이 실시간으로 바뀐다(IA-13)', async () => {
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
    seedIa(docs.a!, '알림톡');
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    await expect
      .element(b.getByRole('group', { name: '알림톡 항목' }))
      .toBeVisible();

    await a.getByRole('button', { name: '하위 항목' }).click();
    await a.getByRole('textbox', { name: '항목 이름' }).fill('공고 홈');
    await expect
      .element(b.getByRole('group', { name: '공고 홈 항목' }))
      .toBeVisible();
    expect(selectIaNodes(docs.b!).map((node) => node.title)).toEqual([
      '알림톡',
      '공고 홈',
    ]);

    await b.getByRole('group', { name: '공고 홈 항목' }).click();
    const bName = b.getByRole('textbox', { name: '항목 이름' });
    await expect.element(bName).toHaveValue('공고 홈');
    await a.getByRole('textbox', { name: '항목 이름' }).fill('공고 목록');
    await expect.element(bName).toHaveValue('공고 목록');
  });
});
