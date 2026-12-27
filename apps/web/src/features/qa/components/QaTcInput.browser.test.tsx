import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
  setQaTcCell,
} from '@polaris/doc-model';
import { qaTcCollabName } from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';

function seed(qaCaseId: string) {
  const doc = qaTcDocFromContent(defaultQaTcContent());
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider };
}

async function renderEditor(qaCaseId: string) {
  return render(
    <StrictMode>
      <QaTcEditor
        qaCaseId={qaCaseId}
        readOnly={false}
        collabUrl={inject('collabUrl')}
      />
    </StrictMode>,
  );
}

describe('TC 입력과 시트 추가', () => {
  it('조합 중 같은 셀의 원격 변경은 표시를 유지하고 조합을 바꾸지 않으면 원격 값을 남긴다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const input = screen.getByRole('textbox', { name: '1행 테스트 항목' });
    await expect.element(input).toBeVisible();
    const element = input.element() as HTMLTextAreaElement;
    element.focus();
    element.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true }),
    );
    const sheet = projectQaTc(server.doc).sheets[0]!;
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: sheet.columns[0]!.id,
      value: '원격 값',
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(element.value).toBe('');
    element.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true, data: '' }),
    );
    await expect.poll(() => element.value).toBe('원격 값');
    expect(
      projectQaTc(server.doc).sheets[0]!.rows[0]!.cells[sheet.columns[0]!.id],
    ).toBe('원격 값');
    server.provider.destroy();
  });

  it('포커스가 있고 조합 중이 아니면 같은 셀의 원격 값을 반영한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const input = screen.getByRole('textbox', { name: '1행 테스트 항목' });
    await expect.element(input).toBeVisible();
    const element = input.element() as HTMLTextAreaElement;
    element.focus();
    const sheet = projectQaTc(server.doc).sheets[0]!;
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: sheet.columns[0]!.id,
      value: '포커스 중 원격 값',
    });
    await expect.element(input).toHaveValue('포커스 중 원격 값');
    element.blur();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(
      projectQaTc(server.doc).sheets[0]!.rows[0]!.cells[sheet.columns[0]!.id],
    ).toBe('포커스 중 원격 값');
    server.provider.destroy();
  });

  it('조합 중 같은 셀에 원격 변경이 오고 조합 값이 바뀌면 조합된 값을 쓴다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const input = screen.getByRole('textbox', { name: '1행 테스트 항목' });
    await expect.element(input).toBeVisible();
    const element = input.element() as HTMLTextAreaElement;
    element.focus();
    element.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true }),
    );
    const sheet = projectQaTc(server.doc).sheets[0]!;
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: sheet.columns[0]!.id,
      value: '원격 값',
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(element.value).toBe('');
    const setter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )!.set!.bind(element);
    setter('한글');
    element.dispatchEvent(new InputEvent('input', { bubbles: true }));
    expect(element.value).toBe('한글');
    element.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true, data: '한글' }),
    );
    await expect
      .poll(
        () =>
          projectQaTc(server.doc).sheets[0]!.rows[0]!.cells[
            sheet.columns[0]!.id
          ],
      )
      .toBe('한글');
    await expect.element(input).toHaveValue('한글');
    server.provider.destroy();
  });

  it('시트를 추가하면 기본 열과 빈 행 5개가 생기고 시트 이름을 바꿀 수 있다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    await expect
      .element(screen.getByRole('tab', { name: '시트1' }))
      .toBeVisible();
    await screen.getByRole('button', { name: '시트 추가' }).click();
    await expect
      .element(screen.getByRole('tab', { name: '시트2' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .poll(() => {
        const sheet = projectQaTc(server.doc).sheets[1];
        return sheet
          ? [sheet.columns.map((column) => column.title), sheet.rows.length]
          : null;
      })
      .toEqual([['테스트 항목', '절차', '기대 결과'], 5]);
    await userEvent.dblClick(screen.getByRole('tab', { name: '시트2' }));
    await userEvent.fill(
      screen.getByRole('textbox', { name: '시트 이름' }),
      '회귀 테스트',
    );
    await expect
      .poll(() => projectQaTc(server.doc).sheets[1]?.name)
      .toBe('회귀 테스트');
    server.provider.destroy();
  });

  it('셀 입력에 키보드 포커스가 있으면 포커스 테두리가 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const input = screen.getByRole('textbox', { name: '1행 테스트 항목' });
    await expect.element(input).toBeVisible();
    await userEvent.click(input);
    const cell = input.element().closest('[data-tc-row]')!;
    const style = getComputedStyle(cell.firstElementChild!);
    expect(style.borderTopWidth).not.toBe('0px');
    expect(style.borderTopColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(style.boxShadow).not.toBe('none');
    server.provider.destroy();
  });

  it('시트 탭에서 F2로 이름 변경을 시작하고 Escape로 입력을 끝낸다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const tab = screen.getByRole('tab', { name: '시트1' });
    await expect.element(tab).toBeVisible();
    await expect.element(tab).toHaveAttribute('aria-selected', 'true');
    tab.element().focus();
    await userEvent.keyboard('{F2}');
    const input = screen.getByRole('textbox', { name: '시트 이름' });
    await expect.element(input).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect
      .element(screen.getByRole('tab', { name: '시트1' }))
      .toBeVisible();
    expect(
      screen.getByRole('textbox', { name: '시트 이름' }).query(),
    ).toBeNull();
    server.provider.destroy();
  });
});
