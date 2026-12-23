import {
  addFlowStep,
  seedFlow,
  selectFlowCanvas,
  selectFlows,
  setFlowLabel,
  setFlowStepDesign,
} from '@polaris/doc-model';
import { FlowStepType } from '@polaris/schema';
import { useEffect, useRef } from 'react';
import { describe, expect, inject, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { FlowEditor } from '@/editors/flow';
import { useCollabDocument } from '@/shared/collab';
import { useDocUndo } from '@/shared/undo';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { nextUndoStep } from '@/shared/testing/undo-step';
import { useViewport } from '@/shared/testing/viewport';
import { FixedPanelSlot } from '@/editors/canvas/testing/panel-layout';

const VIEWPORT = { width: 1280, height: 1300 };
const BOX = { width: 1200, height: 620 };
const EMPTY_SPOT = { x: 260, y: 460 };
const PANEL_WIDTH = 360;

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
        <FlowEditor doc={collab.doc} undoOrigin={undoOrigin} />
      </FixedPanelSlot>
    </div>
  );
}

/** 같은 문서를 연 두 편집기(a · b) */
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
  return { screen, docs: { a: docs.a!, b: docs.b! } };
}

describe('사용자 흐름 동시 편집', () => {
  useViewport(VIEWPORT);

  it('두 provider: 한쪽에서 만든 단계 · 고친 이름이 다른 쪽에 보이고, ⌘Z는 내 변경만 되돌린다', async () => {
    const { screen, docs } = await openTwo();
    seedFlow(docs.a);
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    await expect
      .element(b.getByRole('group', { name: '시작 단계' }))
      .toBeVisible();
    const flowId = selectFlows(docs.b)[0]!.id;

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

    addFlowStep(docs.b, { flowId, stepType: 'end', at: { x: 300, y: 0 } });
    await expect
      .element(a.getByRole('group', { name: '종료 단계' }))
      .toBeVisible();

    await a.getByRole('group', { name: '시작 단계' }).click();
    await userEvent.keyboard(UNDO_KEYS);
    await expect
      .element(b.getByRole('group', { name: '공고 목록 단계' }))
      .not.toBeInTheDocument();
    await expect
      .element(b.getByRole('group', { name: '종료 단계' }))
      .toBeVisible();
    expect(
      selectFlowCanvas(docs.b, flowId).steps.map((step) => step.stepType),
    ).toContain('end');
  });

  it('두 provider: 팀원이 고친 단계 이름 · 디자인 속성이 열린 패널 값에 바로 보인다(W05-03)', async () => {
    const { screen, docs } = await openTwo();
    seedFlow(docs.a);
    const a = screen.getByTestId('a');
    await a.getByRole('group', { name: '시작 단계' }).click();
    const name = a.getByRole('textbox', { name: '단계 이름' });
    await expect.element(name).toHaveValue('시작');

    const flowId = selectFlows(docs.b)[0]!.id;
    const startId = selectFlowCanvas(docs.b, flowId).steps[0]!.id;
    setFlowLabel(docs.b, startId, '진입');
    setFlowStepDesign(docs.b, startId, { fontSize: 18 });
    await expect.element(name).toHaveValue('진입');
    await a.getByText('디자인 속성').click();
    await expect
      .element(a.getByRole('textbox', { name: '크기' }))
      .toHaveValue('18');
  });

  it('팀원이 이름을 고친 내 단계를 지운 뒤 ⌘Z로 고친 이름째 되살린다(C-10)', async () => {
    const { screen, docs } = await openTwo();
    seedFlow(docs.a);
    const a = screen.getByTestId('a');
    await a.getByRole('button', { name: '행동', exact: true }).click();
    await page
      .elementLocator(a.element().querySelector('.react-flow__pane')!)
      .click({ position: EMPTY_SPOT });
    const actionOnB = () => {
      const [flow] = selectFlows(docs.b);
      return flow
        ? selectFlowCanvas(docs.b, flow.id).steps.find(
            (step) => step.stepType === FlowStepType.enum.action,
          )
        : undefined;
    };
    await expect.poll(actionOnB).toBeDefined();
    setFlowLabel(docs.b, actionOnB()!.id, '팀원 이름');
    const step = a.getByRole('group', { name: '팀원 이름 단계' });
    await step.click();
    await nextUndoStep();
    await userEvent.keyboard('{Delete}');
    await expect.element(step).not.toBeInTheDocument();

    await userEvent.keyboard(UNDO_KEYS);
    await expect.element(step).toBeVisible();
    await expect.poll(() => actionOnB()?.title).toBe('팀원 이름');
  });
});
