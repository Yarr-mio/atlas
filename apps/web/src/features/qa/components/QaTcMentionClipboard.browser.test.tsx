import { HocuspocusProvider } from '@hocuspocus/provider';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  addQaTcEnvColumn,
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
  setQaTcCell,
} from '@polaris/doc-model';
import { QaTcColumnKind, mentionToken, qaTcCollabName } from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { QA_TC_RESULT_MENU_TITLE } from '@/features/qa/components/QaTcResultMenu';
import { QA_TC_MENTION_CLIPBOARD } from '@/features/qa/lib/qa-tc-mention';
import { createQueryClient } from '@/shared/query/query-client';

const FIRST = '01900000-0000-7000-8000-000000000001';
const TOKEN = mentionToken('김하늘', FIRST);

function seed(qaCaseId: string, value: string, env = false) {
  const content = defaultQaTcContent();
  const sheet = content.sheets[0]!;
  sheet.rows[0]!.cells[sheet.columns[0]!.id] = value;
  const doc = qaTcDocFromContent(content);
  if (env) {
    addQaTcEnvColumn(doc, {
      sheetId: sheet.id,
      id: crypto.randomUUID(),
      name: 'Chrome',
    });
  }
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider };
}

async function renderEditor(qaCaseId: string, two = false) {
  const editor = (testId: string) => (
    <div data-testid={testId}>
      <QaTcEditor
        qaCaseId={qaCaseId}
        readOnly={false}
        collabUrl={inject('collabUrl')}
      />
    </div>
  );
  const screen = await render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        {editor('client-a')}
        {two && editor('client-b')}
      </QueryClientProvider>
    </StrictMode>,
  );
  await expect
    .element(
      screen
        .getByTestId('client-a')
        .getByRole('textbox', { name: '1행 테스트 항목' }),
    )
    .toBeVisible();
  return screen;
}

type Screen = Awaited<ReturnType<typeof renderEditor>>;

function field(screen: Screen, name: string, client = 'client-a') {
  return screen.getByTestId(client).getByRole('textbox', { name }).element() as
    HTMLTextAreaElement | HTMLInputElement;
}

function storedCell(doc: ReturnType<typeof seed>['doc'], row = 0) {
  const sheet = projectQaTc(doc).sheets[0]!;
  return sheet.rows[row]!.cells[sheet.columns[0]!.id] ?? '';
}

function press(target: HTMLElement, init: KeyboardEventInit) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
  );
}

function clipboard(type: string, data: DataTransfer, target: HTMLElement) {
  target.dispatchEvent(
    new ClipboardEvent(type, {
      clipboardData: data,
      bubbles: true,
      cancelable: true,
    }),
  );
}

describe('TC 자동 줄바꿈 표시', () => {
  it('셀 너비로 자동 줄바꿈된 긴 글이 잘리지 않는다', async () => {
    const id = crypto.randomUUID();
    const text =
      '자동으로 줄바꿈되는 긴 문장을 셀 안에 넣어서 아래쪽 내용까지 모두 보이는지 확인합니다 자동으로 줄바꿈되는 긴 문장';
    const server = seed(id, text);
    const screen = await renderEditor(id);
    const target = field(screen, '1행 테스트 항목');
    await expect.poll(() => target.value).toBe(text);
    await expect
      .poll(() => target.scrollHeight - target.clientHeight)
      .toBeLessThanOrEqual(1);
    server.provider.destroy();
  });

  it('셀 너비로 자동 줄바꿈된 멘션 태그가 잘리지 않는다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id, `adfafs 안녕하세요 ${TOKEN} 뒤의 글자`);
    const screen = await renderEditor(id);
    const target = field(screen, '1행 테스트 항목');
    await expect.poll(() => target.value).toContain('@김하늘');
    const overlay = () =>
      target
        .closest('[data-tc-row]')!
        .querySelector<HTMLElement>('[data-qa-tc-mention-overlay]');
    await expect.poll(() => overlay()).not.toBeNull();
    await expect
      .poll(() => overlay()!.scrollHeight - overlay()!.clientHeight)
      .toBeLessThanOrEqual(1);
    const tag = overlay()!.querySelector('[data-qa-tc-mention-tag]')!;
    expect(tag.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      overlay()!.getBoundingClientRect().bottom + 1,
    );
    server.provider.destroy();
  });
});

describe('TC 담당자 태그 복사와 유지', () => {
  it('복사한 일반 텍스트는 @이름이고 전용 형식의 저장 표기로 붙여넣으면 태그를 유지한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id, `확인 ${TOKEN}`);
    const screen = await renderEditor(id);
    const source = field(screen, '1행 테스트 항목');
    await expect.poll(() => source.value).toBe('확인 @김하늘');
    await userEvent.click(source);
    const copied = new DataTransfer();
    clipboard('copy', copied, source);
    expect(copied.getData('text/plain')).toBe('확인 @김하늘');
    const custom = copied.getData(QA_TC_MENTION_CLIPBOARD);
    expect(custom).toContain(TOKEN);

    const target = field(screen, '2행 테스트 항목');
    await userEvent.click(target);
    const pasted = new DataTransfer();
    pasted.setData('text/plain', copied.getData('text/plain'));
    pasted.setData(QA_TC_MENTION_CLIPBOARD, custom);
    clipboard('paste', pasted, target);
    await expect.poll(() => storedCell(server.doc, 1)).toBe(`확인 ${TOKEN}`);
    server.provider.destroy();
  });

  it('행 이름에 태그를 붙여넣으면 @이름 일반 글자가 된다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id, TOKEN);
    const screen = await renderEditor(id);
    const target = field(screen, '1행 이름');
    await userEvent.click(target);
    const pasted = new DataTransfer();
    pasted.setData('text/plain', '@김하늘');
    pasted.setData(
      QA_TC_MENTION_CLIPBOARD,
      JSON.stringify({ plain: '@김하늘', cells: [[TOKEN]] }),
    );
    clipboard('paste', pasted, target);
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows[0]!.name)
      .toBe('@김하늘');
    server.provider.destroy();
  });

  it('복제와 실행 취소와 다시 실행에서 태그를 유지한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id, TOKEN);
    const screen = await renderEditor(id);
    const source = field(screen, '1행 테스트 항목');
    await userEvent.click(source);
    press(source, { key: 'd', code: 'KeyD', ctrlKey: true });
    await expect.poll(() => storedCell(server.doc, 1)).toBe(TOKEN);
    press(field(screen, '2행 테스트 항목'), {
      key: 'z',
      code: 'KeyZ',
      ctrlKey: true,
    });
    await expect.poll(() => storedCell(server.doc, 1)).toBe('');
    press(source, { key: 'y', code: 'KeyY', ctrlKey: true });
    await expect.poll(() => storedCell(server.doc, 1)).toBe(TOKEN);
    expect(storedCell(server.doc)).toBe(TOKEN);
    server.provider.destroy();
  });

  it('StrictMode의 두 협업 화면에서 같은 셀의 태그 변경을 반영하고 ID를 유지한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id, `앞 ${TOKEN} 뒤`);
    const screen = await renderEditor(id, true);
    const first = field(screen, '1행 테스트 항목');
    const second = () => field(screen, '1행 테스트 항목', 'client-b');
    await expect
      .element(
        screen
          .getByTestId('client-b')
          .getByRole('textbox', { name: '1행 테스트 항목' }),
      )
      .toHaveValue('앞 @김하늘 뒤');
    await userEvent.dblClick(first);
    first.setSelectionRange(0, 0);
    await userEvent.keyboard('시작 ');
    await expect.poll(() => second().value).toBe('시작 앞 @김하늘 뒤');
    expect(storedCell(server.doc)).toBe(`시작 앞 ${TOKEN} 뒤`);

    const sheet = projectQaTc(server.doc).sheets[0]!;
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId: sheet.columns[0]!.id,
      value: `원격 ${TOKEN} 끝`,
    });
    await expect.poll(() => first.value).toBe('원격 @김하늘 끝');
    await expect.poll(() => second().value).toBe('원격 @김하늘 끝');
    expect(storedCell(server.doc)).toBe(`원격 ${TOKEN} 끝`);
    first.blur();
    const tag = document
      .querySelector('[data-testid="client-b"]')!
      .querySelector('[data-qa-tc-mention-tag]')!;
    const input = second();
    expect(getComputedStyle(input).color).toBe('rgba(0, 0, 0, 0)');
    expect(tag.textContent).toContain('김하늘');
    expect(tag.querySelector('[role="img"]')).not.toBeNull();
    await expect
      .poll(
        () =>
          document
            .querySelector('[data-testid="client-b"]')!
            .querySelectorAll('[data-qa-tc-mention-tag]').length,
      )
      .toBe(1);
    server.provider.destroy();
  });
});

describe('TC 환경별 결과 상태 메뉴', () => {
  it('환경별 결과 칸에서 상태 메뉴로 고르고 닫힌 배지에 점을 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id, '', true);
    const screen = await renderEditor(id);
    const select = screen.getByRole('combobox', { name: '1행 Chrome 결과' });
    await expect.element(select).toBeVisible();
    await select.click();
    await expect
      .element(screen.getByRole('checkbox', { name: '실패' }))
      .toBeVisible();
    expect(
      [...document.querySelectorAll('legend')].filter(
        (legend) =>
          legend.textContent === QA_TC_RESULT_MENU_TITLE &&
          legend.checkVisibility(),
      ),
    ).toHaveLength(1);
    await screen.getByRole('checkbox', { name: '실패' }).click();
    const sheet = () => projectQaTc(server.doc).sheets[0]!;
    await expect
      .poll(() => {
        const current = sheet();
        const column = current.columns.find(
          (item) => item.kind === QaTcColumnKind.envResult,
        )!;
        return current.rows[0]!.cells[column.id];
      })
      .toBe('fail');
    await expect
      .poll(() =>
        screen
          .getByRole('checkbox', { name: '실패', includeHidden: true })
          .all()
          .some((item) => item.element().checkVisibility()),
      )
      .toBe(false);
    await expect.element(select).toHaveAttribute('aria-expanded', 'false');
    const badge = select
      .element()
      .parentElement!.querySelector(
        'span[aria-hidden] span.bg-status-danger-bg',
      );
    expect(badge?.textContent).toBe('실패');
    const chevron = select.element().querySelector('svg')!;
    expect(badge!.getBoundingClientRect().right).toBeLessThanOrEqual(
      chevron.getBoundingClientRect().left,
    );
    server.provider.destroy();
  });
});
