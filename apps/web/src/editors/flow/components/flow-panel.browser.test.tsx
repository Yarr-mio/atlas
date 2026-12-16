import {
  addFlowEdge,
  addFlowStep,
  selectFlowCanvas,
  setFlowLabel,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type * as Y from 'yjs';
import {
  APP_WIDTH_AT_1280,
  DRAG_STEPS,
  edgesOf,
  renderEditor,
  seededDoc,
  stepsOf,
  useDesktopViewport,
} from '@/editors/flow/testing/flow-editor-fixture';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { overlaps } from '@/shared/testing/rect';

const BEND_DRAG = { x: 50, y: 0 };
/** 사용자가 고른 채우기 색(문서 데이터, 테마 색 아님) */
const PICKED = { r: 255, g: 238, b: 170 };
const HEX_BASE = 16;
const HEX_DIGITS = 2;
const pickedHex = `#${[PICKED.r, PICKED.g, PICKED.b]
  .map((channel) => channel.toString(HEX_BASE).padStart(HEX_DIGITS, '0'))
  .join('')}`;

/** 시작 → 행동 연결선(텍스트 "상세 열기") + 종료 */
function drawnDoc() {
  const { doc, flowId } = seededDoc();
  const start = stepsOf(doc, flowId)[0]!.id;
  const action = addFlowStep(doc, {
    flowId,
    stepType: 'action',
    at: { x: 0, y: 160 },
  })!;
  const end = addFlowStep(doc, {
    flowId,
    stepType: 'end',
    at: { x: 320, y: 160 },
  })!;
  const edge = addFlowEdge(doc, start, action)!;
  setFlowLabel(doc, edge, '상세 열기');
  return { doc, flowId, start, action, end, edge };
}

const stepOf = (doc: Y.Doc, flowId: string, id: string) =>
  selectFlowCanvas(doc, flowId).steps.find((step) => step.id === id)!;

/** 고른 단계가 있는 채 새 단계를 놓을 빈 자리(캔버스 왼쪽 위 기준 px) */
const PLACEMENTS = [
  { tool: '분기', at: { x: 260, y: 520 } },
  { tool: '화면', at: { x: 560, y: 620 } },
] as const;
const SELECTED_NODE = /selected/;

const rectOf = (locator: { element: () => Element }) =>
  locator.element().getBoundingClientRect();

describe('사용자 흐름 패널', () => {
  useDesktopViewport();

  it('단계를 고르면 패널 · 작은 막대가 열리고, 이름 · 유형 · 디자인 속성이 캔버스에 바로 보인다(FL-8 · FL+4)', async () => {
    const { doc, flowId, action } = drawnDoc();
    const { screen } = await renderEditor(doc, { panel: true });
    await screen.getByRole('group', { name: '행동 단계' }).click();

    await expect
      .element(screen.getByRole('heading', { name: '관련 요구사항 · 정책' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('toolbar', { name: '단계 막대' }))
      .toBeVisible();
    const name = screen.getByRole('textbox', { name: '단계 이름' });
    await expect.element(name).toHaveValue('행동');
    const tools = screen
      .getByRole('toolbar', { name: '흐름 도구' })
      .element()
      .getBoundingClientRect();
    const zoom = screen
      .getByRole('button', { name: '맞춤' })
      .element()
      .getBoundingClientRect();
    expect(zoom.bottom <= tools.top || zoom.left >= tools.right).toBe(true);
    await expect
      .element(screen.getByRole('combobox', { name: '연결할 화면' }))
      .toBeDisabled();

    await name.fill('공고 목록');
    await expect
      .element(screen.getByRole('group', { name: '공고 목록 단계' }))
      .toBeVisible();

    await screen.getByRole('combobox', { name: '단계 유형' }).click();
    await screen.getByRole('option', { name: '분기' }).click();
    await vi.waitFor(() =>
      expect(stepOf(doc, flowId, action).stepType).toBe('decision'),
    );

    await screen.getByText('디자인 속성').click();
    await screen.getByLabelText('채우기', { exact: true }).fill(pickedHex);
    await screen.getByRole('textbox', { name: '크기' }).fill('20');
    await screen.getByRole('combobox', { name: '글꼴' }).click();
    await screen.getByRole('option', { name: '고운돋움' }).click();
    await vi.waitFor(() =>
      expect(stepOf(doc, flowId, action).design).toEqual({
        fill: pickedHex,
        fontSize: 20,
        font: 'gowun_dodum',
      }),
    );
    const node = screen.getByRole('group', { name: '공고 목록 단계' });
    const shape = node.element().querySelector('svg')!;
    expect(getComputedStyle(shape).fill).toBe(
      `rgb(${PICKED.r}, ${PICKED.g}, ${PICKED.b})`,
    );
    const text = node.getByText('공고 목록', { exact: true }).element();
    expect(getComputedStyle(text).fontSize).toBe('20px');
  });

  it('단계를 고른 채 도구로 새 단계를 놓으면 새 단계가 골라지고 패널이 그 단계로 열린다(FL-4b · W06-fix2)', async () => {
    const { doc, flowId } = drawnDoc();
    const { screen, pane } = await renderEditor(doc, { panel: true });
    const name = screen.getByRole('textbox', { name: '단계 이름' });
    await screen.getByRole('group', { name: '행동 단계' }).click();
    await expect.element(name).toHaveValue('행동');

    for (const { tool, at } of PLACEMENTS) {
      const before = stepsOf(doc, flowId).length;
      await screen.getByRole('button', { name: tool, exact: true }).click();
      await pane.click({ position: at });
      await vi.waitFor(() =>
        expect(stepsOf(doc, flowId)).toHaveLength(before + 1),
      );
      const placed = stepsOf(doc, flowId).at(-1)!;
      await expect.element(name).toHaveValue(placed.title);
      const node = screen.getByRole('group', { name: `${placed.title} 단계` });
      await expect
        .element(
          page.elementLocator(node.element().closest('.react-flow__node')!),
        )
        .toHaveClass(SELECTED_NODE);
    }
  });

  it('패널이 열린 1280 창에서 도구 모음 · 확대 조절이 개수 글자를 가리지 않는다(W5-D10 · O3)', async () => {
    const { doc } = drawnDoc();
    const { screen } = await renderEditor(doc, {
      panel: true,
      width: APP_WIDTH_AT_1280,
    });
    await screen.getByRole('group', { name: '행동 단계' }).click();
    await expect
      .element(screen.getByRole('heading', { name: '관련 요구사항 · 정책' }))
      .toBeVisible();

    const count = screen.getByText('단계 3 · 연결선 1');
    await expect.element(count).toBeVisible();
    const tools = rectOf(screen.getByRole('toolbar', { name: '흐름 도구' }));
    const zoom = rectOf(screen.getByRole('button', { name: '맞춤' }));
    expect(overlaps(rectOf(count), tools)).toBe(false);
    expect(overlaps(rectOf(count), zoom)).toBe(false);
    expect(overlaps(zoom, tools)).toBe(false);
  });

  it('작은 막대 `이 단계에서 연결` 뒤 다른 단계를 누르면 그 단계에서 연결선이 생긴다', async () => {
    const { doc, flowId, action, end } = drawnDoc();
    const { screen } = await renderEditor(doc, { panel: true });
    await screen.getByRole('group', { name: '행동 단계' }).click();
    await screen
      .getByRole('toolbar', { name: '단계 막대' })
      .getByRole('button', { name: '이 단계에서 연결' })
      .click();
    await expect
      .element(screen.getByRole('button', { name: '연결선', exact: true }))
      .toHaveAttribute('aria-pressed', 'true');
    await screen.getByRole('group', { name: '종료 단계' }).click();
    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(2));
    expect(edgesOf(doc, flowId)[1]).toMatchObject({ from: action, to: end });
  });

  it('연결선을 고르면 패널에서 텍스트 · 경로 · 출발 · 도착을 바꾸고 같은 단계는 고를 수 없다. 아무것도 안 고르면 닫힌다(FL-9 · AC-PE-08)', async () => {
    const { doc, flowId, start, end } = drawnDoc();
    const { screen } = await renderEditor(doc, { panel: true });
    await screen.getByText('상세 열기', { exact: true }).click();
    const panel = screen.getByRole('complementary', { name: '연결선 속성' });
    await expect.element(panel).toBeVisible();

    await panel.getByRole('textbox', { name: '연결선 텍스트' }).fill('저장');
    await expect
      .element(screen.getByTestId('canvas-edge-label'))
      .toHaveTextContent('저장');
    await panel.getByRole('textbox', { name: '연결선 텍스트' }).fill('');
    await expect
      .element(screen.getByTestId('canvas-edge-label'))
      .not.toBeInTheDocument();

    await panel.getByRole('combobox', { name: '연결선 설정' }).click();
    await screen.getByRole('option', { name: '세로 우선' }).click();
    await vi.waitFor(() =>
      expect(edgesOf(doc, flowId)[0]!.route).toBe('vertical'),
    );

    await panel.getByRole('combobox', { name: '출발 단계' }).click();
    await expect
      .element(screen.getByRole('option', { name: '행동' }))
      .not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await panel.getByRole('combobox', { name: '도착 단계' }).click();
    await screen.getByRole('option', { name: '종료' }).click();
    await vi.waitFor(() =>
      expect(edgesOf(doc, flowId)[0]).toMatchObject({ from: start, to: end }),
    );

    await screen.getByTestId('editor').click({ position: { x: 60, y: 500 } });
    await expect.element(panel).not.toBeInTheDocument();
  });

  it('고른 연결선의 끝점을 실제 포인터로 다른 단계 연결점에 끌어 놓으면 도착이 바뀌고, 가운데 손잡이를 끌면 꺾임이 옮겨진다(FL-9 · W05-fix2)', async () => {
    const { doc, flowId, start, end } = drawnDoc();
    const { screen } = await renderEditor(doc, { panel: true });
    await screen.getByText('상세 열기', { exact: true }).click();
    await expect
      .element(screen.getByTestId('canvas-edge-end').first())
      .toBeInTheDocument();

    const frame = screen.getByTestId('editor').element();
    const anchor = frame.querySelector('.react-flow__edgeupdater-target');
    if (!anchor) {
      throw new Error('끝점 손잡이가 없다');
    }
    await screen.getByRole('group', { name: '종료 단계' }).hover();
    await userEvent.pointer([
      { target: page.elementLocator(anchor) },
      { keys: '[MouseLeft>]' },
      { target: screen.getByLabelText('종료 왼쪽 연결점', { exact: true }) },
      { keys: '[/MouseLeft]' },
    ]);
    await vi.waitFor(() =>
      expect(edgesOf(doc, flowId)[0]).toMatchObject({ from: start, to: end }),
    );

    await screen.getByText('상세 열기', { exact: true }).click();
    const bend = screen.getByTestId('canvas-edge-bend');
    const at = bend.element().getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    await userEvent.dragAndDrop(bend, screen.getByTestId('editor'), {
      targetPosition: {
        x: at.left - box.left + at.width / 2 + BEND_DRAG.x,
        y: at.top - box.top + at.height / 2 + BEND_DRAG.y,
      },
      steps: DRAG_STEPS,
    });
    await vi.waitFor(() =>
      expect(edgesOf(doc, flowId)[0]!.bend?.x).toBeGreaterThan(0),
    );
  });

  it('패널 입력은 ⌘Z로 되돌린다', async () => {
    const { doc, flowId, action } = drawnDoc();
    const { screen } = await renderEditor(doc, { panel: true });
    await screen.getByRole('group', { name: '행동 단계' }).click();
    const name = screen.getByRole('textbox', { name: '단계 이름' });
    await name.fill('공고 목록');
    await vi.waitFor(() =>
      expect(stepOf(doc, flowId, action).title).toBe('공고 목록'),
    );
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() =>
      expect(stepOf(doc, flowId, action).title).toBe('행동'),
    );
    await expect.element(name).toHaveValue('행동');
  });
});
