import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import { qaTcCollabName } from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';

function seed(qaCaseId: string) {
  const content = defaultQaTcContent();
  const columnId = content.sheets[0]!.columns[0]!.id;
  content.sheets[0]!.rows[0]!.cells[columnId] = 'dfdf';
  content.sheets[0]!.rows[1]!.cells[columnId] = 'dfdf';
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
    .element(screen.getByRole('textbox', { name: '2행 테스트 항목' }))
    .toBeVisible();
  return screen;
}

function cellBox(
  screen: Awaited<ReturnType<typeof renderEditor>>,
  name: string,
) {
  const input = screen.getByRole('textbox', { name }).element();
  return input.closest('td, th') as HTMLElement;
}

function press(target: EventTarget, init: KeyboardEventInit) {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function column(doc: ReturnType<typeof seed>['doc']) {
  const sheet = projectQaTc(doc).sheets[0]!;
  return sheet.rows.map((row) => row.cells[sheet.columns[0]!.id] ?? '');
}

describe('셀 자체 선택의 단축키', () => {
  it.each([
    ['Mac', { metaKey: true }],
    ['Windows', { ctrlKey: true }],
  ])(
    '%s에서 셀 테두리를 눌러 선택한 뒤 복제하고 페이지 저장을 막는다',
    async (_, mod) => {
      const id = crypto.randomUUID();
      const server = seed(id);
      const screen = await renderEditor(id);
      const box = cellBox(screen, '2행 테스트 항목');
      await userEvent.click(box, { position: { x: 1, y: 1 } });
      await expect
        .poll(() => box.querySelector('[data-tc-selected="true"]') !== null)
        .toBe(true);
      const target = document.activeElement ?? box;
      const event = press(target, { key: 'd', code: 'KeyD', ...mod });
      expect(event.defaultPrevented).toBe(true);
      await expect
        .poll(() => column(server.doc).slice(0, 3))
        .toEqual(['dfdf', 'dfdf', 'dfdf']);
      server.provider.destroy();
    },
  );

  it('표 영역에 포커스가 있어도 선택한 셀을 복제하고 실행 취소한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const input = screen.getByRole('textbox', { name: '2행 테스트 항목' });
    await userEvent.click(input);
    const root = input.element().closest('[tabindex="-1"]') as HTMLElement;
    root.focus();
    const duplicate = press(root, { key: 'd', code: 'KeyD', metaKey: true });
    expect(duplicate.defaultPrevented).toBe(true);
    await expect.poll(() => column(server.doc)[2]).toBe('dfdf');
    press(root, { key: 'z', code: 'KeyZ', metaKey: true });
    await expect.poll(() => column(server.doc)[2]).toBe('');
    server.provider.destroy();
  });

  it('셀 테두리에서 Shift와 클릭으로 여러 셀을 선택하고 복사와 붙여넣기를 한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    await userEvent.click(cellBox(screen, '1행 테스트 항목'), {
      position: { x: 1, y: 1 },
    });
    await userEvent.click(cellBox(screen, '2행 테스트 항목'), {
      position: { x: 1, y: 1 },
      modifiers: ['Shift'],
    });
    await expect
      .poll(() => document.querySelectorAll('[data-tc-selected="true"]').length)
      .toBe(2);

    const target = document.activeElement ?? document.body;
    const copied = new DataTransfer();
    target.dispatchEvent(
      new ClipboardEvent('copy', {
        clipboardData: copied,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(copied.getData('text/plain')).toBe('dfdf\ndfdf');

    const pasted = new DataTransfer();
    pasted.setData('text/plain', '붙임');
    target.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: pasted,
        bubbles: true,
        cancelable: true,
      }),
    );
    await expect
      .poll(() => column(server.doc).slice(0, 2))
      .toEqual(['붙임', '붙임']);
    server.provider.destroy();
  });
});
