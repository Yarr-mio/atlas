import {
  addFlowEdge,
  selectFlowCanvas,
  selectFlows,
  setFlowLabel,
} from '@polaris/doc-model';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  edgesOf,
  EMPTY_SPOT,
  FIT_TOLERANCE,
  OTHER_SPOT,
  renderEditor,
  seededDoc,
  stepsOf,
  useDesktopViewport,
} from '@/editors/flow/testing/flow-editor-fixture';
import {
  composeWithEnter,
  endComposing,
} from '@/shared/testing/composing-enter';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { HALF } from '@/shared/geometry';
import { overlaps } from '@/shared/testing/rect';

/** 빈 흐름 `시작` 단계 가운데가 올 캔버스 높이 비율(위쪽 3분의 1, D12) */
const START_HEIGHT_RATIO = 1 / 3;
const KEY_DOWN = 'keydown';
const COMPOSITION_START = 'compositionstart';

/** 글자 사이 0ms 연타: 다시 그리기 전에 키가 잇달아 온다(W05 브리핑 O4) */
function typeAtOnce(target: Element, text: string) {
  for (const key of text) {
    target.dispatchEvent(new KeyboardEvent(KEY_DOWN, { key, bubbles: true }));
  }
}

describe('사용자 흐름 편집기', () => {
  useDesktopViewport();

  it('빈 문서는 "A · 흐름 1"과 시작 단계 하나, 안내 글이다(C24 · AC-PE-01)', async () => {
    const { doc } = seededDoc();
    const { screen } = await renderEditor(doc);
    await expect
      .element(screen.getByRole('combobox', { name: '흐름' }))
      .toHaveTextContent('A · 흐름 1');
    await expect
      .element(
        screen.getByText('아래 도구 모음에서 단계를 골라 캔버스에 놓으세요'),
      )
      .toBeVisible();
    await expect.element(screen.getByText('단계 1 · 연결선 0')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '맞춤' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '선택' }))
      .toHaveAttribute('aria-pressed', 'true');
  });

  it('`새 흐름`으로 "B · 흐름 2"가 생겨 골라지고, `흐름 정보`로 이름(필수) · 목적 · 역할 · 시작 조건을 고치고 흐름을 지운다(FL-1 · FL-2)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen } = await renderEditor(doc);
    const picker = screen.getByRole('combobox', { name: '흐름' });

    await screen.getByRole('button', { name: '새 흐름' }).click();
    await expect.element(picker).toHaveTextContent('B · 흐름 2');
    expect(selectFlows(doc)).toHaveLength(2);

    await screen.getByRole('button', { name: '흐름 정보' }).click();
    const name = screen.getByRole('textbox', { name: '흐름 이름' });
    await name.fill('');
    await screen.getByRole('button', { name: '저장' }).click();
    await expect
      .element(screen.getByText('흐름 이름을 입력하세요'))
      .toBeVisible();

    await name.fill('공고 저장');
    await screen
      .getByRole('textbox', { name: '목적' })
      .fill('관심 공고 모으기');
    await screen.getByRole('textbox', { name: '사용자 역할' }).fill('구직자');
    await screen.getByRole('textbox', { name: '시작 조건' }).fill('로그인');
    await screen.getByRole('button', { name: '저장' }).click();
    await expect.element(picker).toHaveTextContent('B · 공고 저장');
    expect(selectFlows(doc)[1]).toMatchObject({
      title: '공고 저장',
      purpose: '관심 공고 모으기',
      role: '구직자',
      startCondition: '로그인',
    });

    await screen.getByRole('button', { name: '흐름 정보' }).click();
    await screen.getByRole('button', { name: '흐름 삭제' }).click();
    await expect
      .element(
        screen.getByText(
          '이 흐름 안의 단계와 연결선을 삭제합니다. 연결된 원본 화면은 유지됩니다.',
        ),
      )
      .toBeVisible();
    await screen.getByRole('button', { name: '삭제', exact: true }).click();
    await expect.element(picker).toHaveTextContent('A · 흐름 1');
    expect(selectFlows(doc).map((flow) => flow.id)).toEqual([flowId]);
  });

  it('도형 도구로 누른 자리 · Enter면 화면 가운데 · 끌어 놓은 자리에 단계가 생기고 시작과 잇지 않는다(FL-3 · FL-4)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen, pane } = await renderEditor(doc);
    const action = screen.getByRole('button', { name: '행동', exact: true });

    await action.click();
    await expect.element(action).toHaveAttribute('aria-pressed', 'true');
    await pane.click({ position: EMPTY_SPOT });
    await expect
      .element(screen.getByRole('group', { name: '행동 단계' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '선택' }))
      .toHaveAttribute('aria-pressed', 'true');

    await screen.getByRole('button', { name: '분기' }).click();
    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByRole('group', { name: '분기 단계' }))
      .toBeVisible();

    await userEvent.dragAndDrop(
      screen.getByRole('button', { name: '종료' }),
      pane,
      { targetPosition: OTHER_SPOT },
    );
    await expect
      .element(screen.getByRole('group', { name: '종료 단계' }))
      .toBeVisible();

    await screen.getByRole('button', { name: '도형 더보기' }).click();
    await screen.getByRole('menuitem', { name: '데이터베이스' }).click();
    await pane.click({ position: { x: EMPTY_SPOT.x, y: EMPTY_SPOT.y - 200 } });
    await expect
      .element(screen.getByRole('group', { name: '데이터베이스 단계' }))
      .toBeVisible();

    expect(stepsOf(doc, flowId).map((step) => step.stepType)).toEqual([
      'start',
      'action',
      'decision',
      'end',
      'database',
    ]);
    expect(edgesOf(doc, flowId)).toEqual([]);
  });

  it('빈 캔버스에서 바로 치면 포인터 자리에 텍스트가 생기고, F2 · 더블클릭으로 단계 이름을 그 자리에서 고친다(FL-5 · FL-6)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen, pane } = await renderEditor(doc);

    await pane.hover({ position: EMPTY_SPOT });
    await userEvent.keyboard('a');
    const text = screen.getByRole('textbox', { name: '텍스트 내용' });
    await expect.element(text).toHaveFocus();
    await userEvent.keyboard('bc{Enter}');
    await expect
      .element(screen.getByRole('note', { name: '텍스트' }))
      .toHaveTextContent('abc');
    expect(selectFlowCanvas(doc, flowId).notes).toMatchObject([
      { text: 'abc' },
    ]);

    const start = screen.getByRole('group', { name: '시작 단계' });
    await start.click();
    await userEvent.keyboard('{F2}');
    const name = screen.getByRole('textbox', { name: '단계 이름' });
    await expect.element(name).toHaveFocus();
    await userEvent.keyboard('진입{Shift>}{Enter}{/Shift}화면{Enter}');
    await vi.waitFor(() =>
      expect(stepsOf(doc, flowId)[0]!.title).toBe('진입\n화면'),
    );

    await screen.getByRole('group', { name: '진입\n화면 단계' }).dblClick();
    await userEvent.keyboard('취소될 이름{Escape}');
    expect(stepsOf(doc, flowId)[0]!.title).toBe('진입\n화면');
  });

  it('단계 이름은 한글 조합 중 Enter로 확정되지 않고, 조합이 끝난 뒤 Enter로 확정된다(FL-6)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen } = await renderEditor(doc);
    await screen.getByRole('group', { name: '시작 단계' }).click();
    await userEvent.keyboard('{F2}');
    const name = screen.getByRole('textbox', { name: '단계 이름' });
    await expect.element(name).toHaveFocus();

    await composeWithEnter('진입');
    await expect.element(name).toHaveFocus();
    expect(stepsOf(doc, flowId)[0]!.title).toBe('시작');
    await endComposing('진입');
    await userEvent.keyboard('{Enter}');
    await expect.element(name).not.toBeInTheDocument();
    expect(stepsOf(doc, flowId)[0]!.title).toBe('진입');
  });

  it('0ms로 몰아 쳐도 바로 타자 텍스트는 하나만 생기고 빈 텍스트가 남지 않는다(FL-5 · O4)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen, pane } = await renderEditor(doc);
    await pane.hover({ position: EMPTY_SPOT });

    typeAtOnce(pane.element(), 'abc');
    const text = screen.getByRole('textbox', { name: '텍스트 내용' });
    await expect.element(text).toHaveFocus();
    await expect.element(text).toHaveValue('abc');
    await userEvent.keyboard('d{Enter}');
    await expect
      .element(screen.getByRole('note', { name: '텍스트' }))
      .toHaveTextContent('abcd');
    expect(selectFlowCanvas(doc, flowId).notes).toMatchObject([
      { text: 'abcd' },
    ]);
  });

  it('한글 조합 시작(compositionstart)에서도 바로 타자 입력칸이 열리고, 비운 채 마치면 텍스트를 남기지 않는다(FL-5 · O5)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen, pane } = await renderEditor(doc);
    await pane.hover({ position: EMPTY_SPOT });
    const compose = () =>
      pane
        .element()
        .dispatchEvent(
          new CompositionEvent(COMPOSITION_START, { bubbles: true }),
        );

    compose();
    const text = screen.getByRole('textbox', { name: '텍스트 내용' });
    await expect.element(text).toHaveFocus();
    await expect.element(text).toHaveValue('');
    await userEvent.keyboard('한글{Enter}');
    await vi.waitFor(() =>
      expect(selectFlowCanvas(doc, flowId).notes).toMatchObject([
        { text: '한글' },
      ]),
    );

    await pane.hover({ position: OTHER_SPOT });
    compose();
    await expect.element(text).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(text).not.toBeInTheDocument();
    expect(selectFlowCanvas(doc, flowId).notes).toHaveLength(1);
  });

  it('빈 흐름의 `시작`은 캔버스 위쪽 3분의 1에 있고, 도구 + Enter로 놓은 단계와 겹치지 않는다(D12 · O9)', async () => {
    const { doc } = seededDoc();
    const { screen } = await renderEditor(doc);
    const box = screen.getByTestId('editor').element().getBoundingClientRect();
    const start = screen.getByRole('group', { name: '시작 단계' });
    await vi.waitFor(() => {
      const rect = start.element().getBoundingClientRect();
      expect(
        Math.abs(
          rect.top +
            rect.height / HALF -
            (box.top + box.height * START_HEIGHT_RATIO),
        ),
      ).toBeLessThan(FIT_TOLERANCE);
    });

    await screen.getByRole('button', { name: '행동', exact: true }).click();
    await userEvent.keyboard('{Enter}');
    const action = screen.getByRole('group', { name: '행동 단계' });
    await expect.element(action).toBeVisible();
    expect(
      overlaps(
        start.element().getBoundingClientRect(),
        action.element().getBoundingClientRect(),
      ),
    ).toBe(false);
  });

  it('시작 · 행동 · 분기 · 종료를 그리고 잇고, 팀원이 바꾼 단계 이름이 바로 보인다(AC-PE-08 그리기)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen, pane } = await renderEditor(doc);
    const spots = [
      { tool: '행동', at: { x: 260, y: 420 } },
      { tool: '분기', at: { x: 560, y: 420 } },
      { tool: '종료', at: { x: 860, y: 420 } },
    ];
    for (const { tool, at } of spots) {
      await screen.getByRole('button', { name: tool, exact: true }).click();
      await pane.click({ position: at });
    }
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(4));
    const [start, action, decision, end] = stepsOf(doc, flowId);
    addFlowEdge(doc, start!.id, action!.id);
    addFlowEdge(doc, action!.id, decision!.id);
    addFlowEdge(doc, decision!.id, end!.id);
    await expect.element(screen.getByText('단계 4 · 연결선 3')).toBeVisible();

    setFlowLabel(doc, action!.id, '공고 목록');
    await expect
      .element(screen.getByRole('group', { name: '공고 목록 단계' }))
      .toBeVisible();
  });

  it('⌘Z로 방금 만든 단계를 되돌린다(C-10)', async () => {
    const { doc, flowId } = seededDoc();
    const { screen, pane } = await renderEditor(doc);
    await screen.getByRole('button', { name: '행동', exact: true }).click();
    await pane.click({ position: EMPTY_SPOT });
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(2));
    await userEvent.keyboard(UNDO_KEYS);
    await vi.waitFor(() => expect(stepsOf(doc, flowId)).toHaveLength(1));
    await expect
      .element(screen.getByRole('group', { name: '행동 단계' }))
      .not.toBeInTheDocument();
  });
});
