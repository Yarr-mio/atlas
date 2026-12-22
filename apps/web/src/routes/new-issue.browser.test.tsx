import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { renderAt } from '@/routes/testing/render-route';
import { PROJECT_PATH, stubIssues } from '@/routes/testing/stub-issues';
import { useViewport } from '@/shared/testing/viewport';

/** 입력기가 처리하는 키의 keyCode */
const IME_KEY_CODE = 229;

function openGate() {
  let open = () => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('새 이슈 창(H01)의 Enter · 닫기', () => {
  useViewport({ width: 1280, height: 800 });

  it('새 라벨 이름에서 Enter는 라벨만 만든다. 한글 조합을 끝내는 Enter로는 아무것도 만들지 않는다', async () => {
    const issues = stubIssues();
    const { screen, router } = await renderAt(`${PROJECT_PATH}/issues?new=1`);
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    await dialog.getByRole('textbox', { name: '제목' }).fill('라벨 Enter');
    await dialog.getByRole('button', { name: '라벨: 없음' }).click();
    const labels = screen.getByRole('dialog', { name: '라벨', exact: true });
    const name = labels.getByRole('textbox', { name: '새 라벨 이름' });

    await name.click();
    await cdp().send('Input.imeSetComposition', {
      text: '버그',
      selectionStart: 2,
      selectionEnd: 2,
    });
    const composingEnter = {
      type: 'rawKeyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: IME_KEY_CODE,
    } as const;
    await cdp().send('Input.dispatchKeyEvent', composingEnter);
    await cdp().send('Input.insertText', { text: '버그' });
    await expect.element(name).toHaveValue('버그');
    expect(issues.labels).toEqual([]);

    await userEvent.keyboard('{Enter}');
    await expect
      .element(labels.getByRole('checkbox', { name: '버그' }))
      .toBeChecked();
    await expect.element(name).toHaveValue('');
    await userEvent.keyboard('{Enter}');
    await labels.getByRole('checkbox', { name: '버그' }).click();
    await userEvent.keyboard('{Enter}');

    expect(issues.labels.map((label) => label.name)).toEqual(['버그']);
    expect(issues.created).toEqual([]);
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues`);
    await expect.element(dialog).toBeVisible();
  });

  it.each(['담당: 없음', '문서 연결', '상위 이슈', '기획 연결'])(
    '`%s` 팝오버의 찾기 칸에서 Enter는 이슈를 만들지 않는다',
    async (button) => {
      const issues = stubIssues();
      const { screen, router } = await renderAt(`${PROJECT_PATH}/issues?new=1`);
      const dialog = screen.getByRole('dialog', { name: '새 이슈' });
      await dialog.getByRole('textbox', { name: '제목' }).fill('팝오버 Enter');
      await dialog.getByRole('button', { name: button }).click();
      await expect
        .poll(() => document.activeElement?.closest('[popover]'))
        .toBeTruthy();
      await userEvent.keyboard('없는 이름{Enter}');
      await expect.element(dialog).toBeVisible();
      expect(issues.created).toEqual([]);
      expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues`);
    },
  );

  it('만드는 중에 창을 닫아도 잇기 실패를 알린다', async () => {
    const gate = openGate();
    const issues = stubIssues(gate.opened);
    const [doc] = issues.common;
    const { screen } = await renderAt(`${PROJECT_PATH}/issues?new=1`);
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    await dialog.getByRole('textbox', { name: '제목' }).fill('닫기');
    await dialog.getByRole('button', { name: '문서 연결' }).click();
    await screen
      .getByRole('list', { name: '개발 문서 후보' })
      .getByRole('button', { name: doc!.title, exact: true })
      .click();
    await dialog.getByRole('button', { name: '만들기', exact: true }).click();
    await dialog.getByRole('button', { name: '취소' }).click();
    await expect.element(dialog).not.toBeInTheDocument();

    gate.open();
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(
        `ATLAS-1 이슈는 만들었지만 잇지 못한 것이 있습니다: ${doc!.title}. 이슈의 연결 탭에서 다시 이을 수 있습니다.`,
      );
  });

  it('만드는 중에 Esc로 닫고 실패한 것이 없으면 그대로 닫힌다', async () => {
    const gate = openGate();
    const issues = stubIssues(gate.opened);
    const { screen, router } = await renderAt(`${PROJECT_PATH}/issues?new=1`);
    const dialog = screen.getByRole('dialog', { name: '새 이슈' });
    await dialog.getByRole('textbox', { name: '제목' }).fill('닫기');
    await dialog.getByRole('button', { name: '만들기', exact: true }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();

    gate.open();
    await expect.poll(() => router.state.location.search).toEqual({});
    expect(router.state.location.pathname).toBe(`${PROJECT_PATH}/issues`);
    expect(issues.created).toHaveLength(1);
  });
});
