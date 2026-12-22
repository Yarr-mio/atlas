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
  const id = content.sheets[0]!.columns[0]!.id;
  ['가', '나', '다', ''].forEach((value, index) => {
    content.sheets[0]!.rows[index]!.cells[id] = value;
  });
  content.sheets[0]!.rows[0]!.name = 'TC1';
  content.sheets[0]!.rows[1]!.name = 'TC2';
  content.sheets[0]!.rows[2]!.name = 'TC3';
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
  return screen.getByRole('textbox', { name }).element() as HTMLTextAreaElement;
}

function press(target: HTMLElement, init: KeyboardEventInit) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
  );
}

function column(doc: ReturnType<typeof seed>['doc']) {
  const sheet = projectQaTc(doc).sheets[0]!;
  return sheet.rows.map((row) => row.cells[sheet.columns[0]!.id] ?? '');
}

describe('TC 줄바꿈과 높이', () => {
  it('선택 상태의 Shift+Enter는 입력 상태가 되고 기존 값 끝에 줄바꿈한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = input(screen, '1행 테스트 항목');
    await userEvent.click(target);
    const before = target.getBoundingClientRect().height;
    press(target, { key: 'Enter', shiftKey: true });
    await expect.poll(() => column(server.doc)[0]).toBe('가\n');
    await expect.poll(() => document.activeElement).toBe(target);
    await expect
      .poll(() => target.getBoundingClientRect().height)
      .toBeGreaterThan(before);
    expect(target.scrollHeight).toBeLessThanOrEqual(target.clientHeight + 1);
    server.provider.destroy();
  });

  it('입력 상태의 일반 셀과 비고에서 Shift+Enter는 줄바꿈하고 높이를 늘린다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    for (const name of ['1행 테스트 항목', '1행 비고']) {
      const target = input(screen, name);
      await userEvent.dblClick(target);
      const before = target.getBoundingClientRect().height;
      await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
      await expect.poll(() => target.value.endsWith('\n')).toBe(true);
      await expect
        .poll(() => target.getBoundingClientRect().height)
        .toBeGreaterThan(before);
      expect(document.activeElement).toBe(target);
    }
    server.provider.destroy();
  });

  it('원격 변경의 줄바꿈과 긴 글이 셀 높이에 반영된다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = input(screen, '2행 테스트 항목');
    const before = target.getBoundingClientRect().height;
    const sheet = projectQaTc(server.doc).sheets[0]!;
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[1]!.id,
      columnId: sheet.columns[0]!.id,
      value: '첫째\n둘째\n셋째\n넷째',
    });
    await expect
      .element(screen.getByRole('textbox', { name: '2행 테스트 항목' }))
      .toHaveValue('첫째\n둘째\n셋째\n넷째');
    await expect
      .poll(() => target.getBoundingClientRect().height)
      .toBeGreaterThan(before);
    expect(getComputedStyle(target).overflowY).toBe('hidden');
    server.provider.destroy();
  });

  it('표 위에 복제와 줄바꿈 안내 문구가 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    await expect
      .element(
        screen.getByText(
          '행 이름은 원하는 만큼 셀을 선택한 후 복제하면 자동으로 번호가 매겨져요. 일반 셀과 비고에서는 Shift+Enter로 줄바꿈할 수 있어요.',
        ),
      )
      .toBeVisible();
    server.provider.destroy();
  });
});

describe('TC 복제 선택', () => {
  it.each([
    ['Mac', { metaKey: true }],
    ['Windows', { ctrlKey: true }],
  ])(
    '%s 수정 키로 가와 나를 다 아래에 복제하고 새 칸을 선택한 뒤 한 번에 실행 취소한다',
    async (_, mod) => {
      const id = crypto.randomUUID();
      const server = seed(id);
      const screen = await renderEditor(id);
      const target = input(screen, '1행 테스트 항목');
      await userEvent.click(target);
      press(target, { key: 'ArrowDown', shiftKey: true });
      press(target, { key: 'd', code: 'KeyD', ...mod });
      await expect
        .poll(() => column(server.doc).slice(0, 5))
        .toEqual(['가', '나', '다', '가', '나']);
      await expect
        .poll(
          () => document.querySelectorAll('[data-tc-selected="true"]').length,
        )
        .toBe(2);
      expect(
        input(screen, '4행 테스트 항목').closest('[data-tc-selected="true"]'),
      ).not.toBeNull();
      press(input(screen, '4행 테스트 항목'), {
        key: 'z',
        code: 'KeyZ',
        ...mod,
      });
      await expect
        .poll(() => column(server.doc).slice(0, 5))
        .toEqual(['가', '나', '다', '', '']);
      server.provider.destroy();
    },
  );

  it('행이 부족하면 행을 추가해 복제하고 실행 취소로 추가한 행까지 되돌린다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const last = input(screen, '5행 테스트 항목');
    await userEvent.click(last);
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', '마');
    last.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
    await expect.poll(() => column(server.doc)[4]).toBe('마');
    const first = input(screen, '1행 테스트 항목');
    await userEvent.click(first);
    press(first, { key: 'ArrowDown', shiftKey: true });
    press(first, { key: 'd', code: 'KeyD', ctrlKey: true });
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows.length)
      .toBe(7);
    await expect.poll(() => column(server.doc).slice(5)).toEqual(['가', '나']);
    press(input(screen, '6행 테스트 항목'), {
      key: 'z',
      code: 'KeyZ',
      metaKey: true,
    });
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows.length)
      .toBe(5);
    server.provider.destroy();
  });
});
