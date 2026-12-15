import { addFlowEdge, addFlowStep, setFlowLabel } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  DRAG_STEPS,
  edgesOf,
  renderEditor,
  seededDoc,
  stepsOf,
  useDesktopViewport,
} from '@/editors/flow/testing/flow-editor-fixture';

/** 축소 배율 확인: 이 배율 이하로 줄이되 단순 상자(LOD)보다는 크게 */
const SMALL_ZOOM_PERCENT = 60;
const ZOOM_PATTERN = /(\d+)%/;
const MAX_ZOOM_OUT_CLICKS = 10;
const NO_SHADOW = 'none';
const DROP_ZONE = '.canvas-drop-zone';
const EDGE_LABEL = '상세 열기';

/** 시작 아래로 행동 · 그 오른쪽에 분기 */
function drawnDoc() {
  const { doc, flowId } = seededDoc();
  const start = stepsOf(doc, flowId)[0]!.id;
  const action = addFlowStep(doc, {
    flowId,
    stepType: 'action',
    at: { x: 0, y: 200 },
  })!;
  const decision = addFlowStep(doc, {
    flowId,
    stepType: 'decision',
    at: { x: 320, y: 200 },
  })!;
  return { doc, flowId, start, action, decision };
}

function dropZoneOf(step: Locator): Element {
  const zone = step.element().querySelector(DROP_ZONE);
  if (!zone) {
    throw new Error('단계 놓는 자리가 없다');
  }
  return zone;
}

const zoomPercent = (output: Locator) =>
  Number(ZOOM_PATTERN.exec(output.element().textContent)?.[1]);

const onlyEdge = (doc: Y.Doc, flowId: string) => edgesOf(doc, flowId)[0];

describe('흐름 연결선을 도착 단계 몸통에 놓기(FL-7 · W06-09)', () => {
  useDesktopViewport();

  it('연결점에서 끌어 다른 단계 몸통 가운데에 놓으면 연결선이 생긴다', async () => {
    const { doc, flowId, start, action } = drawnDoc();
    const { screen } = await renderEditor(doc);
    const from = screen.getByLabelText('시작 아래 연결점', { exact: true });

    await userEvent.dragAndDrop(
      from,
      screen.getByRole('group', { name: '행동 단계' }),
      { steps: DRAG_STEPS, force: true },
    );

    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(1));
    expect(onlyEdge(doc, flowId)).toMatchObject({ from: start, to: action });
  });

  it('끄는 동안 놓을 단계를 강조하고, 출발 단계 자신은 강조하지 않는다', async () => {
    const { doc, flowId, start, decision } = drawnDoc();
    const { screen } = await renderEditor(doc);
    const startStep = screen.getByRole('group', { name: '시작 단계' });
    const actionStep = screen.getByRole('group', { name: '행동 단계' });
    const decisionStep = screen.getByRole('group', { name: '분기 단계' });

    await userEvent.hover(
      screen.getByLabelText('시작 아래 연결점', { exact: true }),
    );
    await userEvent.pointer([{ keys: '[MouseLeft>]' }]);
    await userEvent.hover(actionStep, { force: true });
    await userEvent.hover(decisionStep, { force: true });
    const zone = dropZoneOf(decisionStep);
    await expect.element(page.elementLocator(zone)).toHaveClass(/valid/);
    expect(getComputedStyle(zone).boxShadow).not.toBe(NO_SHADOW);
    expect(getComputedStyle(dropZoneOf(actionStep)).boxShadow).toBe(NO_SHADOW);
    expect(getComputedStyle(dropZoneOf(startStep)).boxShadow).toBe(NO_SHADOW);

    await userEvent.pointer([{ keys: '[/MouseLeft]' }]);
    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(1));
    expect(onlyEdge(doc, flowId)).toMatchObject({ from: start, to: decision });
    expect(getComputedStyle(zone).boxShadow).toBe(NO_SHADOW);
  });

  it('60% 이하로 줄여도 다른 단계 몸통 가운데에 놓으면 잇는다', async () => {
    const { doc, flowId, start, decision } = drawnDoc();
    const { screen } = await renderEditor(doc);
    const output = screen.getByRole('status', { name: '확대 비율' });
    const zoomOut = screen.getByRole('button', { name: '축소' });
    for (
      let clicks = 0;
      clicks < MAX_ZOOM_OUT_CLICKS && zoomPercent(output) > SMALL_ZOOM_PERCENT;
      clicks += 1
    ) {
      await zoomOut.click();
    }
    expect(zoomPercent(output)).toBeLessThanOrEqual(SMALL_ZOOM_PERCENT);

    await userEvent.dragAndDrop(
      screen.getByLabelText('시작 아래 연결점', { exact: true }),
      screen.getByRole('group', { name: '분기 단계' }),
      { steps: DRAG_STEPS, force: true },
    );

    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(1));
    expect(onlyEdge(doc, flowId)).toMatchObject({ from: start, to: decision });
  });

  it('출발 단계 자신의 몸통에 놓으면 잇지 않는다', async () => {
    const { doc, flowId } = drawnDoc();
    const { screen } = await renderEditor(doc);
    const action = screen.getByRole('group', { name: '행동 단계' });

    await userEvent.dragAndDrop(
      screen.getByLabelText('행동 오른쪽 연결점', { exact: true }),
      action,
      { steps: DRAG_STEPS, force: true },
    );

    await expect.element(screen.getByText('단계 3 · 연결선 0')).toBeVisible();
    expect(edgesOf(doc, flowId)).toHaveLength(0);
  });

  it('고른 연결선의 끝점을 다른 단계 몸통에 끌어 놓으면 도착이 바뀐다(FL-9)', async () => {
    const { doc, flowId, start, action, decision } = drawnDoc();
    setFlowLabel(doc, addFlowEdge(doc, start, action)!, EDGE_LABEL);
    const { screen } = await renderEditor(doc);
    await screen.getByText(EDGE_LABEL, { exact: true }).click();
    await expect
      .element(screen.getByTestId('canvas-edge-end').first())
      .toBeInTheDocument();
    const frame = screen.getByTestId('editor').element();
    const anchor = frame.querySelector('.react-flow__edgeupdater-target');
    if (!anchor) {
      throw new Error('끝점 손잡이가 없다');
    }

    await userEvent.dragAndDrop(
      page.elementLocator(anchor),
      screen.getByRole('group', { name: '분기 단계' }),
      { steps: DRAG_STEPS, force: true },
    );

    await vi.waitFor(() =>
      expect(onlyEdge(doc, flowId)).toMatchObject({
        from: start,
        to: decision,
      }),
    );
  });
});
