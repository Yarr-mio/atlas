import {
  NEW_IA_NODE_TITLE,
  seedIa,
  selectIaNodes,
  updateIaNode,
} from '@polaris/doc-model';
import { useEffect, useRef } from 'react';
import { describe, expect, inject, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { IaEditor } from '@/editors/ia';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { nextUndoStep } from '@/shared/testing/undo-step';
import { useViewport } from '@/shared/testing/viewport';
import { FixedPanelSlot } from '@/editors/canvas/testing/panel-layout';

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
  const { synced } = collab.connection;
  useEffect(() => {
    if (synced) {
      onSynced(collab.doc);
    }
  }, [synced, collab.doc, onSynced]);
  return (
    <div ref={scope} data-testid={label} style={{ ...BOX, display: 'flex' }}>
      <FixedPanelSlot width={PANEL_WIDTH}>
        <IaEditor doc={collab.doc} undoOrigin={undoOrigin} />
      </FixedPanelSlot>
    </div>
  );
}

/** 같은 문서를 연 두 편집기(a · b). 최상위 항목 하나로 시작한다 */
async function openTwo() {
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
  return { a, b, docs: { a: docs.a!, b: docs.b! } };
}

describe('IA 동시 편집', () => {
  useViewport(VIEWPORT);

  it('두 provider: 한쪽에서 만든 항목이 다른 쪽에 보이고, 연 패널 값이 실시간으로 바뀐다(IA-13)', async () => {
    const { a, b, docs } = await openTwo();
    await expect
      .element(b.getByRole('group', { name: '알림톡 항목' }))
      .toBeVisible();

    await a.getByRole('button', { name: '하위 항목' }).click();
    await a.getByRole('textbox', { name: '항목 이름' }).fill('공고 홈');
    await expect
      .element(b.getByRole('group', { name: '공고 홈 항목' }))
      .toBeVisible();
    expect(selectIaNodes(docs.b).map((node) => node.title)).toEqual([
      '알림톡',
      '공고 홈',
    ]);

    await b.getByRole('group', { name: '공고 홈 항목' }).click();
    const bName = b.getByRole('textbox', { name: '항목 이름' });
    await expect.element(bName).toHaveValue('공고 홈');
    await a.getByRole('textbox', { name: '항목 이름' }).fill('공고 목록');
    await expect.element(bName).toHaveValue('공고 목록');
  });

  it('팀원이 이름을 고친 내 항목을 지운 뒤 ⌘Z로 고친 이름째 되살린다(C-10)', async () => {
    const { a, docs } = await openTwo();
    await a.getByRole('button', { name: '하위 항목' }).click();
    await expect
      .poll(() => selectIaNodes(docs.b).map((node) => node.title))
      .toEqual(['알림톡', NEW_IA_NODE_TITLE]);
    updateIaNode(docs.b, selectIaNodes(docs.b)[1]!.id, { title: '팀원 이름' });
    const node = a.getByRole('group', { name: '팀원 이름 항목' });
    await node.click();
    await nextUndoStep();
    await a.getByRole('button', { name: '항목 삭제' }).click();
    await page.getByRole('button', { name: '삭제', exact: true }).click();
    await expect.element(node).not.toBeInTheDocument();

    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(node).toBeVisible();
    await expect
      .poll(() => selectIaNodes(docs.b).map(({ title }) => title))
      .toEqual(['알림톡', '팀원 이름']);
  });
});
