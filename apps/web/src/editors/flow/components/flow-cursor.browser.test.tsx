import { addFlowStep } from '@polaris/doc-model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  centerOf,
  cursorAt,
  cursorOver,
  dragBetween,
  hitAt,
  moveTo,
  zoomOutTo,
} from '@/editors/canvas/testing/cursor';
import {
  DRAG_STEPS,
  EMPTY_SPOT,
  edgesOf,
  FIT_TOLERANCE,
  renderEditor,
  seededDoc,
  stepsOf,
  useDesktopViewport,
} from '@/editors/flow/testing/flow-editor-fixture';

const MIN_HANDLE_ZOOM_PERCENT = 40;
const QUARTER = 4;
const NEAR_HANDLE_PX = 6;
const PAN_PX = 40;

function drawnDoc() {
  const { doc, flowId } = seededDoc();
  addFlowStep(doc, { flowId, stepType: 'action', at: { x: 0, y: 200 } });
  return { doc, flowId };
}

async function renderDrawn() {
  const { doc, flowId } = drawnDoc();
  const { screen, pane } = await renderEditor(doc);
  const paneBox = pane.element().getBoundingClientRect();
  const start = screen.getByRole('group', { name: '시작 단계' }).element();
  await vi.waitFor(() =>
    expect(
      Math.abs(centerOf(start).x - (paneBox.x + paneBox.width / 2)),
    ).toBeLessThan(FIT_TOLERANCE),
  );
  const empty = { x: paneBox.x + EMPTY_SPOT.x, y: paneBox.y + EMPTY_SPOT.y };
  return { doc, flowId, screen, pane, empty };
}

describe('흐름 캔버스 포인터 모양(C+9 · 이슈 193)', () => {
  useDesktopViewport();
  afterEach(() => userEvent.cleanup());

  it('빈 곳은 기본 화살표, 단계 위는 pointer, 연결점 위는 crosshair', async () => {
    const { screen, empty } = await renderDrawn();
    const step = screen.getByRole('group', { name: '행동 단계' });

    expect(cursorAt(empty)).toBe('default');
    expect(cursorOver(step.element())).toBe('pointer');
    await userEvent.hover(step);
    expect(
      cursorOver(
        screen.getByLabelText('행동 오른쪽 연결점', { exact: true }).element(),
      ),
    ).toBe('crosshair');
  });

  it('스페이스바를 누르면 grab, 누른 채 끄는 동안 grabbing, 떼면 기본 화살표', async () => {
    const { pane, empty } = await renderDrawn();
    const moved = { x: empty.x + PAN_PX, y: empty.y + PAN_PX };

    await moveTo(pane, empty);
    await userEvent.keyboard('[Space>]');
    await vi.waitFor(() => expect(cursorAt(empty)).toBe('grab'));
    await userEvent.pointer([{ keys: '[MouseLeft>]' }]);
    await moveTo(pane, moved);
    await vi.waitFor(() => expect(cursorAt(moved)).toBe('grabbing'));
    await userEvent.pointer([{ keys: '[/MouseLeft]' }]);
    await userEvent.keyboard('[/Space]');
    await vi.waitFor(() => expect(cursorAt(empty)).toBe('default'));
  });

  it('범위로 여러 단계를 고른 뒤에도 단계 위는 pointer', async () => {
    const { screen, pane } = await renderDrawn();
    const start = screen.getByRole('group', { name: '시작 단계' }).element();
    const action = screen.getByRole('group', { name: '행동 단계' }).element();
    const first = start.getBoundingClientRect();
    const last = action.getBoundingClientRect();

    await dragBetween(
      pane,
      { x: first.left - PAN_PX, y: first.top - PAN_PX },
      { x: last.right + PAN_PX, y: last.bottom + PAN_PX },
      DRAG_STEPS,
    );

    await expect.element(screen.getByText('2개 단계 선택')).toBeVisible();
    expect(cursorOver(start)).toBe('pointer');
    expect(cursorOver(action)).toBe('pointer');
  });

  it('축소해도 연결점 가장자리 근처에서 crosshair이고 그 자리에서 끌어 연결선을 만든다', async () => {
    const { doc, flowId, screen, pane } = await renderDrawn();
    await zoomOutTo(MIN_HANDLE_ZOOM_PERCENT);
    const start = screen.getByRole('group', { name: '시작 단계' });
    await userEvent.hover(start);
    const handle = screen
      .getByLabelText('시작 아래 연결점', { exact: true })
      .element();
    const center = centerOf(handle);
    const near = { x: center.x, y: center.y + NEAR_HANDLE_PX };

    for (const point of [
      near,
      { x: center.x + NEAR_HANDLE_PX / 2, y: center.y + NEAR_HANDLE_PX },
    ]) {
      expect(hitAt(point)).toBe(handle);
      expect(cursorAt(point)).toBe('crosshair');
    }

    const target = centerOf(
      screen.getByRole('group', { name: '행동 단계' }).element(),
    );
    await dragBetween(pane, near, target, DRAG_STEPS);

    const [first, second] = stepsOf(doc, flowId);
    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(1));
    expect(edgesOf(doc, flowId)[0]).toMatchObject({
      from: first!.id,
      to: second!.id,
    });
  });

  it('연결점이 보이는 가장 작은 배율에서도 단계 몸통은 연결점이 덮지 않고 어디를 끌어도 단계를 옮긴다', async () => {
    const { doc, flowId, screen, pane } = await renderDrawn();
    await zoomOutTo(MIN_HANDLE_ZOOM_PERCENT);
    const step = screen.getByRole('group', { name: '행동 단계' });
    await userEvent.hover(step);
    const bodyPoints = () => {
      const box = step.element().getBoundingClientRect();
      const center = centerOf(step.element());
      const dx = box.width / QUARTER;
      const dy = box.height / QUARTER;
      return [
        center,
        { x: center.x, y: center.y - dy },
        { x: center.x, y: center.y + dy },
        { x: center.x - dx, y: center.y },
        { x: center.x + dx, y: center.y },
      ];
    };

    for (const point of bodyPoints()) {
      expect(hitAt(point).closest('.canvas-handle')).toBeNull();
      expect(cursorAt(point)).toBe('pointer');
    }

    for (const index of [1, 2, 4]) {
      const before = stepsOf(doc, flowId)[1]!;
      const from = bodyPoints()[index]!;
      await dragBetween(
        pane,
        from,
        { x: from.x + PAN_PX, y: from.y + PAN_PX },
        DRAG_STEPS,
      );
      await vi.waitFor(() =>
        expect(stepsOf(doc, flowId)[1]!.x).not.toBe(before.x),
      );
    }
    expect(edgesOf(doc, flowId)).toHaveLength(0);
  });
});
