import {
  addFlowStep,
  seedFlow,
  selectFlowCanvas,
  selectFlows,
} from '@polaris/doc-model';
import { useEffect, useRef } from 'react';
import { afterAll, beforeAll, describe, expect, inject, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { FlowEditor } from '@/editors/flow';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';

const VIEWPORT = { width: 1280, height: 1300 };
const BOX = { width: 1200, height: 620 };
const EMPTY_SPOT = { x: 260, y: 460 };
const undoKeys = '{Control>}z{/Control}';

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
      <FlowEditor doc={collab.doc} undoOrigin={undoOrigin} />
    </div>
  );
}

describe('사용자 흐름 동시 편집', () => {
  const original = { width: window.innerWidth, height: window.innerHeight };
  beforeAll(() => page.viewport(VIEWPORT.width, VIEWPORT.height));
  afterAll(() => page.viewport(original.width, original.height));

  it('두 provider: 한쪽에서 만든 단계 · 고친 이름이 다른 쪽에 보이고, ⌘Z는 내 변경만 되돌린다', async () => {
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
    seedFlow(docs.a!);
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    await expect
      .element(b.getByRole('group', { name: '시작 단계' }))
      .toBeVisible();
    const flowId = selectFlows(docs.b!)[0]!.id;

    await a.getByRole('button', { name: '행동', exact: true }).click();
    const pane = page.elementLocator(
      a.element().querySelector('.react-flow__pane')!,
    );
    await pane.click({ position: EMPTY_SPOT });
    await expect
      .element(b.getByRole('group', { name: '행동 단계' }))
      .toBeVisible();

    await a.getByRole('group', { name: '행동 단계' }).click();
    await userEvent.keyboard('{F2}');
    await userEvent.keyboard('공고 목록{Enter}');
    await expect
      .element(b.getByRole('group', { name: '공고 목록 단계' }))
      .toBeVisible();

    addFlowStep(docs.b!, { flowId, stepType: 'end', at: { x: 300, y: 0 } });
    await expect
      .element(a.getByRole('group', { name: '종료 단계' }))
      .toBeVisible();

    await a.getByRole('group', { name: '시작 단계' }).click();
    await userEvent.keyboard(undoKeys);
    await expect
      .element(b.getByRole('group', { name: '공고 목록 단계' }))
      .not.toBeInTheDocument();
    await expect
      .element(b.getByRole('group', { name: '종료 단계' }))
      .toBeVisible();
    expect(
      selectFlowCanvas(docs.b!, flowId).steps.map((step) => step.stepType),
    ).toContain('end');
  });
});
