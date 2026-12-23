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
  const content = defaultQaTcContent();
  content.sheets[0]!.rows[0]!.name = 'TC1';
  const doc = qaTcDocFromContent(content);
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider };
}

async function renderEditor(qaCaseId: string) {
  const screen = await render(
    <StrictMode>
      <QaTcEditor
        qaCaseId={qaCaseId}
        readOnly={false}
        collabUrl={inject('collabUrl')}
      />
    </StrictMode>,
  );
  await expect
    .element(screen.getByRole('textbox', { name: '1행 테스트 항목' }))
    .toBeVisible();
  return screen;
}

type Screen = Awaited<ReturnType<typeof renderEditor>>;

function input(screen: Screen, name: string) {
  return screen.getByRole('textbox', { name }).element() as HTMLElement;
}

function press(
  target: HTMLElement,
  init: KeyboardEventInit & { keyCode?: number },
) {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function paste(target: HTMLElement, text: string) {
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', text);
  target.dispatchEvent(
    new ClipboardEvent('paste', {
      clipboardData,
      bubbles: true,
      cancelable: true,
    }),
  );
}

function cells(doc: ReturnType<typeof seed>['doc']) {
  const sheet = projectQaTc(doc).sheets[0]!;
  return sheet.rows.map((row) =>
    sheet.columns.map((column) => row.cells[column.id] ?? ''),
  );
}

describe('TC 시트 단축키', () => {
  it('Shift와 방향키, Shift와 클릭으로 데이터 행 범위를 선택한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const start = input(screen, '1행 테스트 항목');
    await userEvent.click(start);
    press(start, { key: 'ArrowDown', shiftKey: true });
    await expect
      .poll(() => document.querySelectorAll('[data-tc-selected="true"]').length)
      .toBe(2);
    await userEvent.click(input(screen, '3행 절차'), {
      modifiers: ['Shift'],
    });
    await expect
      .poll(() => document.querySelectorAll('[data-tc-selected="true"]').length)
      .toBe(6);
    expect(
      input(screen, '테스트 항목 열 제목').closest('[data-tc-row]'),
    ).toBeNull();
    server.provider.destroy();
  });

  it.each([
    ['Mac', { metaKey: true }],
    ['Windows', { ctrlKey: true }],
  ])(
    '%s 수정 키로 여러 칸 붙여넣기를 한 번에 실행 취소한다',
    async (_, mod) => {
      const id = crypto.randomUUID();
      const server = seed(id);
      const screen = await renderEditor(id);
      const target = input(screen, '1행 테스트 항목');
      await userEvent.click(target);
      paste(target, '가\t나\n다\t라');
      await expect
        .poll(() =>
          cells(server.doc)
            .slice(0, 2)
            .map((row) => row.slice(0, 2)),
        )
        .toEqual([
          ['가', '나'],
          ['다', '라'],
        ]);
      const event = press(target, { key: 'ㅋ', code: 'KeyZ', ...mod });
      expect(event.defaultPrevented).toBe(true);
      await expect.poll(() => cells(server.doc).flat().join('')).toBe('');
      press(target, { key: 'ㅋ', code: 'KeyZ', shiftKey: true, ...mod });
      await expect
        .poll(() =>
          cells(server.doc)
            .slice(0, 2)
            .map((row) => row.slice(0, 2)),
        )
        .toEqual([
          ['가', '나'],
          ['다', '라'],
        ]);
      server.provider.destroy();
    },
  );

  it.each([
    ['Mac', { metaKey: true }],
    ['Windows', { ctrlKey: true }],
  ])(
    '%s 수정 키로 아래로 복제하고 TC 번호를 늘린 뒤 한 번에 실행 취소한다',
    async (_, mod) => {
      const id = crypto.randomUUID();
      const server = seed(id);
      const screen = await renderEditor(id);
      const target = input(screen, '1행 이름');
      await userEvent.click(target);
      press(target, { key: 'ArrowDown', shiftKey: true });
      press(target, { key: 'ArrowDown', shiftKey: true });
      press(target, { key: 'ㅇ', code: 'KeyD', ...mod });
      const names = () =>
        projectQaTc(server.doc).sheets[0]!.rows.map((row) => row.name);
      await expect
        .poll(() => names().slice(0, 3))
        .toEqual(['TC1', 'TC2', 'TC3']);
      press(target, { key: 'ㅋ', code: 'KeyZ', ...mod });
      await expect.poll(() => names().slice(0, 3)).toEqual(['TC1', '', '']);
      server.provider.destroy();
    },
  );

  it('Windows의 Ctrl+Y로 다시 실행한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = input(screen, '1행 테스트 항목');
    await userEvent.click(target);
    paste(target, '다시');
    await expect.poll(() => cells(server.doc)[0]?.[0]).toBe('다시');
    press(target, { key: 'ㅋ', code: 'KeyZ', ctrlKey: true });
    await expect.poll(() => cells(server.doc)[0]?.[0]).toBe('');
    press(target, { key: 'ㅛ', code: 'KeyY', ctrlKey: true });
    await expect.poll(() => cells(server.doc)[0]?.[0]).toBe('다시');
    server.provider.destroy();
  });

  it('다른 사용자가 고친 셀은 실행 취소로 되돌리지 않는다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = input(screen, '1행 테스트 항목');
    await userEvent.click(target);
    paste(target, '내 값\t내 옆');
    await expect
      .poll(() => cells(server.doc)[0]?.slice(0, 2))
      .toEqual(['내 값', '내 옆']);
    const sheet = projectQaTc(server.doc).sheets[0]!;
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: sheet.columns[0]!.id,
      value: '다른 사용자',
    });
    await expect
      .element(screen.getByRole('textbox', { name: '1행 테스트 항목' }))
      .toHaveValue('다른 사용자');
    press(target, { key: 'z', code: 'KeyZ', metaKey: true });
    await expect.poll(() => cells(server.doc)[0]?.[1]).toBe('');
    expect(cells(server.doc)[0]?.[0]).toBe('다른 사용자');
    server.provider.destroy();
  });

  it('상한을 넘는 붙여넣기는 적용하지 않고 안내한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = input(screen, '1행 테스트 항목');
    await userEvent.click(target);
    paste(target, `적용\n${'가'.repeat(2001)}`);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('붙여넣을 내용이 상한을 넘어 적용하지 않았습니다.');
    expect(cells(server.doc).flat().join('')).toBe('');
    server.provider.destroy();
  });

  it('칸 안에서 Backspace는 한 글자만 지우고 더블클릭으로 입력 상태에 들어간다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = input(screen, '1행 테스트 항목');
    await userEvent.click(target);
    paste(target, '지울 값');
    await expect.poll(() => cells(server.doc)[0]?.[0]).toBe('지울 값');
    await expect
      .element(screen.getByRole('textbox', { name: '1행 테스트 항목' }))
      .toHaveValue('지울 값');
    const field = target as HTMLTextAreaElement;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
    await userEvent.keyboard('{Backspace}');
    await expect.poll(() => cells(server.doc)[0]?.[0]).toBe('지울 ');
    await userEvent.dblClick(target);
    await expect
      .element(screen.getByRole('textbox', { name: '1행 테스트 항목' }))
      .not.toHaveAttribute('readonly');
    server.provider.destroy();
  });
});
