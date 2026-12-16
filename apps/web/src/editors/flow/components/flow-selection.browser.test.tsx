import { addFlowEdge, addFlowStep, setFlowLabel } from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import {
  DRAG_STEPS,
  edgesOf,
  FIT_TOLERANCE,
  renderEditor,
  seededDoc,
  stepsOf,
  useDesktopViewport,
} from '@/editors/flow/testing/flow-editor-fixture';
import { UNDO_KEYS } from '@/shared/testing/keys';

describe('사용자 흐름 연결선 · 선택', () => {
  useDesktopViewport();

  it('단계 가장자리 연결점을 실제 포인터로 끌어 놓으면 연결선이 생기고 골라진다(FL-7 · W05-fix2)', async () => {
    const { doc, flowId } = seededDoc();
    const action = addFlowStep(doc, {
      flowId,
      stepType: 'action',
      at: { x: 0, y: 160 },
    })!;
    const { screen } = await renderEditor(doc);
    const from = screen.getByLabelText('시작 아래 연결점', { exact: true });
    const to = screen.getByLabelText('행동 위 연결점', { exact: true });
    await screen.getByRole('group', { name: '시작 단계' }).hover();

    await userEvent.pointer([
      { target: from },
      { keys: '[MouseLeft>]' },
      { target: to },
      { keys: '[/MouseLeft]' },
    ]);
    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(1));
    expect(edgesOf(doc, flowId)[0]).toMatchObject({
      from: stepsOf(doc, flowId)[0]!.id,
      to: action,
      route: 'orthogonal',
    });
    await expect
      .element(screen.getByText('단계 1 · 연결선 0'))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText('단계 2 · 연결선 1')).toBeVisible();
    await expect
      .element(
        page.elementLocator(document.querySelector('.react-flow__edge')!),
      )
      .toHaveClass(/selected/);
  });

  it('연결선 도구로 출발 · 도착 단계를 차례로 누르면 연결선이 생긴다(FL-7)', async () => {
    const { doc, flowId } = seededDoc();
    addFlowStep(doc, { flowId, stepType: 'end', at: { x: 300, y: 0 } });
    const { screen } = await renderEditor(doc);
    await screen.getByRole('button', { name: '연결선' }).click();
    await screen.getByRole('group', { name: '시작 단계' }).click();
    await screen.getByRole('group', { name: '종료 단계' }).click();
    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(1));
    await expect
      .element(screen.getByRole('button', { name: '선택' }))
      .toHaveAttribute('aria-pressed', 'true');
  });

  it('Shift로 더해 고른 단계에 붙은 연결선이 있으면 확인 창 뒤 지우고 붙은 연결선도 지워지고, `다시는 묻지 않기` 뒤로는 바로 지운다. ⌘Z로 돌아온다(FL-10 · FL-11)', async () => {
    const { doc, flowId } = seededDoc();
    const [start] = stepsOf(doc, flowId);
    const action = addFlowStep(doc, {
      flowId,
      stepType: 'action',
      at: { x: 0, y: 160 },
    })!;
    const end = addFlowStep(doc, {
      flowId,
      stepType: 'end',
      at: { x: 0, y: 320 },
    })!;
    addFlowEdge(doc, start!.id, action);
    addFlowEdge(doc, action, end);
    const { screen } = await renderEditor(doc);

    await screen.getByRole('group', { name: '행동 단계' }).click();
    await screen
      .getByRole('group', { name: '종료 단계' })
      .click({ modifiers: ['Shift'] });
    await expect.element(screen.getByText('2개 단계 선택')).toBeVisible();

    await userEvent.keyboard('{Delete}');
    const dialog = screen.getByRole('dialog', { name: '선택 삭제' });
    await expect.element(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '취소' }).click();
    expect(stepsOf(doc, flowId)).toHaveLength(3);

    await screen.getByRole('button', { name: '선택 삭제' }).click();
    await dialog.getByRole('checkbox', { name: '다시는 묻지 않기' }).click();
    await dialog.getByRole('button', { name: '삭제' }).click();
    await vi.waitFor(() =>
      expect(stepsOf(doc, flowId).map((step) => step.id)).toEqual([start!.id]),
    );
    expect(edgesOf(doc, flowId)).toEqual([]);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(3));
    expect(edgesOf(doc, flowId)).toHaveLength(2);

    await screen.getByRole('group', { name: '종료 단계' }).click();
    await userEvent.keyboard('{Backspace}');
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(2));
    expect(
      screen.getByRole('dialog', { name: '선택 삭제' }).query(),
    ).toBeNull();
  });

  it('붙은 연결선이 없는 단계는 확인 창 없이 바로 지우고 ⌘Z로 돌아온다(FL-11)', async () => {
    const { doc, flowId } = seededDoc();
    const [start] = stepsOf(doc, flowId);
    addFlowStep(doc, { flowId, stepType: 'action', at: { x: 0, y: 160 } });
    const end = addFlowStep(doc, {
      flowId,
      stepType: 'end',
      at: { x: 320, y: 0 },
    })!;
    addFlowEdge(doc, start!.id, end);
    const { screen } = await renderEditor(doc);

    await screen.getByRole('group', { name: '행동 단계' }).click();
    await userEvent.keyboard('{Delete}');
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(2));
    expect(
      screen.getByRole('dialog', { name: '선택 삭제' }).query(),
    ).toBeNull();
    expect(edgesOf(doc, flowId)).toHaveLength(1);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(3));

    await screen.getByRole('group', { name: '행동 단계' }).click();
    await userEvent.keyboard('{Backspace}');
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(2));
    expect(
      screen.getByRole('dialog', { name: '선택 삭제' }).query(),
    ).toBeNull();
  });

  it('연결선만 골라 지우면 확인 창 없이 바로 지우고 단계는 남는다. ⌘Z로 돌아온다(FL-11)', async () => {
    const { doc, flowId } = seededDoc();
    const [start] = stepsOf(doc, flowId);
    const action = addFlowStep(doc, {
      flowId,
      stepType: 'action',
      at: { x: 0, y: 160 },
    })!;
    const edge = addFlowEdge(doc, start!.id, action)!;
    setFlowLabel(doc, edge, '상세 열기');
    const { screen } = await renderEditor(doc);

    await screen.getByText('상세 열기', { exact: true }).click();
    await userEvent.keyboard('{Delete}');
    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toEqual([]));
    expect(
      screen.getByRole('dialog', { name: '선택 삭제' }).query(),
    ).toBeNull();
    expect(stepsOf(doc, flowId)).toHaveLength(2);

    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(edgesOf(doc, flowId)).toHaveLength(1));
  });

  it('선택 도구로 빈 곳을 끌면 범위 안 단계를 고르고, Esc로 선택을 푼다(FL-10 · FL-15)', async () => {
    const { doc, flowId } = seededDoc();
    addFlowStep(doc, { flowId, stepType: 'action', at: { x: 0, y: 160 } });
    const { screen } = await renderEditor(doc);
    const editor = screen.getByTestId('editor');
    const rectOf = (name: string) =>
      screen.getByRole('group', { name }).element().getBoundingClientRect();
    const box = editor.element().getBoundingClientRect();
    await vi.waitFor(() => {
      const center = rectOf('시작 단계');
      expect(
        Math.abs(center.left + center.width / 2 - (box.left + box.width / 2)),
      ).toBeLessThan(FIT_TOLERANCE);
    });
    const start = rectOf('시작 단계');
    const action = rectOf('행동 단계');
    const margin = 40;

    await userEvent.dragAndDrop(editor, editor, {
      sourcePosition: {
        x: start.left - box.left - margin,
        y: start.top - box.top - margin,
      },
      targetPosition: {
        x: action.right - box.left + margin,
        y: action.bottom - box.top + margin,
      },
      steps: DRAG_STEPS,
    });
    await expect.element(screen.getByText('2개 단계 선택')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect
      .element(screen.getByText('2개 단계 선택'))
      .not.toBeInTheDocument();
  });
});
