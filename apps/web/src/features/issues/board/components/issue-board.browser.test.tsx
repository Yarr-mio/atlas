import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { IssueSummary } from '@polaris/schema';
import {
  fakeIssue,
  type FakeIssues,
  MINSEOK,
  replyIssues,
} from '@/features/issues/testing/fake-issues';
import {
  BOARD_PATH,
  renderIssues,
} from '@/features/issues/testing/render-issues';
import { type FakeDevDocs, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { wsKeys } from '@/shared/query/keys';

const DRAG_STEPS = 8;
const DRAGGING_CLASS = 'opacity-40';
const SETTLE_MS = 300;
const TOP = { x: 40, y: 8 };

let store: FakeIssues;
let calls: ApiCall[];

function stub() {
  const tree: FakeDevDocs = { common: [], repositories: [], branches: [] };
  calls = stubApi(
    (call) =>
      replyIssues(store, call) ?? replyDevDocs(tree, call) ?? { body: {} },
  );
}

function moves() {
  return calls.filter(
    (call) => call.method === HttpMethod.Post && call.path.endsWith('/move'),
  );
}

type Screen = Awaited<ReturnType<typeof renderIssues>>['screen'];

const column = (screen: Screen, status: string) =>
  screen.getByRole('list', { name: `${status} 카드` });
const card = (screen: Screen, issue: IssueSummary) =>
  screen.getByRole('listitem', { name: new RegExp(`^${issue.key} `) });

const A = fakeIssue(1, 'todo', { assignees: [MINSEOK] });
const B = fakeIssue(2, 'todo');
const C = fakeIssue(3, 'todo', { blocked: true, blockedReason: '정책 미정' });
const D = fakeIssue(4, 'in_progress', { stale: true });

beforeEach(() => {
  store = { issues: [A, B, C, D], labels: [] };
  stub();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function keysIn(screen: Screen, status: string): string[] {
  return column(screen, status)
    .getByRole('listitem')
    .elements()
    .map((item) => item.getAttribute('aria-label')?.split(' ')[0] ?? '');
}

describe('이슈 보드(E01)', () => {
  useViewport({ width: 1440, height: 900 });

  it('상태 열 다섯 개 · 예외 배지 · 담당이 보이고 정렬 메뉴는 없다', async () => {
    const { screen } = await renderIssues(BOARD_PATH);
    await expect.element(card(screen, A)).toBeVisible();
    expect(
      screen
        .getByRole('region')
        .elements()
        .map((region) => region.getAttribute('aria-label')),
    ).toEqual(['backlog', 'todo', 'in_progress', 'in_review', 'done']);
    await expect.element(card(screen, C).getByText('blocked')).toBeVisible();
    await expect.element(card(screen, C).getByText(/정책 미정/)).toBeVisible();
    await expect.element(card(screen, D).getByText('멈춤')).toBeVisible();
    await expect.element(card(screen, A).getByText(/^민석 ·/)).toBeVisible();
    await expect
      .element(screen.getByRole('combobox', { name: '정렬' }))
      .not.toBeInTheDocument();
  });

  it('끌어서 다른 열로 옮기면 그 열에 보이고 상태 · 앞뒤 이슈를 보낸다', async () => {
    const { screen } = await renderIssues(BOARD_PATH);
    await expect.element(card(screen, B)).toBeVisible();
    await userEvent.dragAndDrop(card(screen, B), column(screen, 'in_review'), {
      steps: DRAG_STEPS,
    });
    await expect.poll(() => keysIn(screen, 'in_review')).toEqual(['ATLAS-2']);
    expect(keysIn(screen, 'todo')).toEqual(['ATLAS-1', 'ATLAS-3']);
    expect(moves()[0]?.body).toEqual({
      status: 'in_review',
      afterNumber: null,
      beforeNumber: null,
    });
  });

  it('다른 열에 놓으면 끌기가 끝나고(흐림 풀림), 뒤이어 바깥에서 끌어온 글은 카드를 다시 옮기지 않는다', async () => {
    const { screen } = await renderIssues(BOARD_PATH);
    await expect.element(card(screen, B)).toBeVisible();
    await userEvent.dragAndDrop(card(screen, B), column(screen, 'in_review'), {
      steps: DRAG_STEPS,
    });
    await expect.poll(() => keysIn(screen, 'in_review')).toEqual(['ATLAS-2']);
    await expect
      .poll((): string => (card(screen, B).element() as HTMLElement).className)
      .not.toContain(DRAGGING_CLASS);

    const outside = document.createElement('p');
    outside.draggable = true;
    outside.textContent = '바깥 글';
    document.body.append(outside);
    await userEvent.dragAndDrop(
      page.elementLocator(outside),
      column(screen, 'done'),
      { steps: DRAG_STEPS },
    );
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    expect(moves()).toHaveLength(1);
    expect(keysIn(screen, 'done')).toEqual([]);
    outside.remove();
  });

  it('같은 열 안에서 끌어 순서를 바꾼다', async () => {
    const { screen } = await renderIssues(BOARD_PATH);
    await expect.element(card(screen, C)).toBeVisible();
    await userEvent.dragAndDrop(card(screen, C), card(screen, A), {
      targetPosition: TOP,
      steps: DRAG_STEPS,
    });
    await expect
      .poll(() => keysIn(screen, 'todo'))
      .toEqual(['ATLAS-3', 'ATLAS-1', 'ATLAS-2']);
    expect(moves()[0]?.body).toEqual({
      status: 'todo',
      afterNumber: null,
      beforeNumber: A.number,
    });
  });

  it('키보드로 카드 메뉴를 열어 상태를 바꾼다(G07)', async () => {
    const { screen } = await renderIssues(BOARD_PATH);
    const menuButton = screen.getByRole('button', { name: 'ATLAS-1 메뉴' });
    await expect.element(menuButton).toBeVisible();
    (menuButton.element() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    const done = screen.getByRole('menuitemradio', { name: 'done' });
    await expect.element(done).toBeVisible();
    (done.element() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => keysIn(screen, 'done')).toEqual(['ATLAS-1']);
    expect(moves()[0]?.body).toMatchObject({ status: 'done' });
  });

  it('옮기기가 실패하면 원래 자리로 돌리고 알린다', async () => {
    store.failNextMove = true;
    const { screen } = await renderIssues(BOARD_PATH);
    await expect.element(card(screen, A)).toBeVisible();
    await userEvent.dragAndDrop(card(screen, A), column(screen, 'done'), {
      steps: DRAG_STEPS,
    });
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('이슈를 옮기지 못했습니다. 원래 자리로 돌렸습니다.');
    await expect
      .poll(() => keysIn(screen, 'todo'))
      .toEqual(['ATLAS-1', 'ATLAS-2', 'ATLAS-3']);
    expect(keysIn(screen, 'done')).toEqual([]);
  });

  it('끄는 중에 다른 사람 변경이 와도(SSE) 끌던 카드는 튕기지 않고, 놓은 뒤 함께 보인다', async () => {
    const { screen, queryClient } = await renderIssues(BOARD_PATH);
    await expect.element(card(screen, B)).toBeVisible();
    const dataTransfer = new DataTransfer();
    card(screen, B)
      .element()
      .dispatchEvent(
        new DragEvent('dragstart', { bubbles: true, dataTransfer }),
      );
    store.issues = store.issues.map((issue) =>
      issue.id === D.id ? { ...issue, status: 'in_review' } : issue,
    );
    await queryClient.invalidateQueries({ queryKey: wsKeys.issues('polaris') });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(keysIn(screen, 'todo')).toEqual(['ATLAS-1', 'ATLAS-2', 'ATLAS-3']);
    expect(keysIn(screen, 'in_progress')).toEqual(['ATLAS-4']);

    const target = column(screen, 'done').element();
    target.dispatchEvent(
      new DragEvent('dragover', {
        bubbles: true,
        cancelable: true,
        dataTransfer,
      }),
    );
    target.dispatchEvent(
      new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }),
    );
    card(screen, B)
      .element()
      .dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer }));
    await expect.poll(() => keysIn(screen, 'done')).toEqual(['ATLAS-2']);
    await expect.poll(() => keysIn(screen, 'in_review')).toEqual(['ATLAS-4']);
  });
});
