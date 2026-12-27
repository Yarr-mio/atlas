import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import { qaTcCollabName, type QaTcColumn } from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';

const LONG_TEXT = '첫째 줄\n둘째 줄\n셋째 줄\n넷째 줄\n다섯째 줄';
const FORMATTED_TEXT = '1. 진입한다\n2. 입력한다';
const EMPTY_CELL = '1행 빈 칸';
const EDGE = 4;
const NO_SHADOW = 'none';

function column(title: string, extra: Partial<QaTcColumn> = {}): QaTcColumn {
  return { id: crypto.randomUUID(), label: '', title, type: 'text', ...extra };
}

function seed(qaCaseId: string) {
  const content = defaultQaTcContent();
  const sheet = content.sheets[0]!;
  const long = column('긴 글');
  const formatted = column('목록');
  sheet.columns = [
    long,
    column('빈 칸'),
    formatted,
    column('주소', { type: 'url' }),
    column('날짜', { type: 'date' }),
    column('iOS', { type: 'status', kind: 'env_result' }),
  ];
  sheet.rows[0]!.cells = {
    [long.id]: LONG_TEXT,
    [formatted.id]: FORMATTED_TEXT,
  };
  sheet.rows[0]!.result = 'pass';
  const doc = qaTcDocFromContent(content);
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  const value = (index: number) =>
    projectQaTc(doc).sheets[0]!.rows[0]!.cells[sheet.columns[index]!.id] ?? '';
  return { provider, value };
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
    .element(screen.getByRole('textbox', { name: '1행 긴 글' }))
    .toHaveValue(LONG_TEXT);
  return screen;
}

type Screen = Awaited<ReturnType<typeof renderEditor>>;

function boxOf(element: Element) {
  return element.closest('td, th') as HTMLElement;
}

function fieldOf(screen: Screen, name: string) {
  return screen.getByRole('textbox', { name }).element() as HTMLElement;
}

function tallest(
  box: HTMLElement,
  shown: (style: CSSStyleDeclaration) => boolean,
) {
  return Math.max(
    0,
    ...[...box.querySelectorAll('*')]
      .filter((element) => shown(getComputedStyle(element)))
      .map((element) => element.getBoundingClientRect().height),
  );
}

function selectedColor() {
  const probe = document.createElement('div');
  probe.style.background = 'var(--color-surface-selected)';
  document.body.append(probe);
  const color = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return color;
}

async function expectFullSelection(box: HTMLElement) {
  const color = selectedColor();
  await expect
    .poll(() => tallest(box, (style) => style.backgroundColor === color))
    .toBeCloseTo(box.clientHeight, 0);
}

async function clickBottom(box: HTMLElement) {
  await userEvent.click(box, {
    position: { x: box.clientWidth / 2, y: box.clientHeight - EDGE },
  });
}

describe('TC 셀 높이', () => {
  it.each([
    ['textbox', '1행 이름'],
    ['textbox', EMPTY_CELL],
    ['textbox', '1행 주소'],
    ['textbox', '1행 날짜'],
    ['combobox', '1행 iOS 결과'],
    ['combobox', '1행 상태'],
    ['textbox', '1행 비고'],
  ])('%s %s 셀을 선택하면 행 전체 높이로 표시한다', async (role, name) => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const field = screen.getByRole(role, { name, exact: true });
    const box = boxOf(field.element());
    expect(box.clientHeight).toBeGreaterThan(80);
    await field.click();
    await expectFullSelection(box);
    await userEvent.keyboard('{Escape}');
    server.provider.destroy();
  });

  it('포커스 테두리는 행 전체 높이이고 글은 셀 위쪽에 있다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const field = fieldOf(screen, EMPTY_CELL);
    const box = boxOf(field);
    await userEvent.click(field);
    await expect
      .poll(() => tallest(box, (style) => style.boxShadow !== NO_SHADOW))
      .toBeCloseTo(box.clientHeight, 0);
    expect(
      field.getBoundingClientRect().top - box.getBoundingClientRect().top,
    ).toBeLessThan(16);
    server.provider.destroy();
  });

  it('셀의 빈 아래쪽을 눌러도 바로 입력된다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const field = fieldOf(screen, EMPTY_CELL);
    await clickBottom(boxOf(field));
    await expect.poll(() => document.activeElement).toBe(field);
    await userEvent.keyboard('abc');
    await expect.poll(() => server.value(1)).toBe('abc');
    server.provider.destroy();
  });

  it('목록이 있는 셀의 빈 아래쪽을 눌러도 입력칸이 열린다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const box = boxOf(screen.getByText('진입한다').element());
    await clickBottom(box);
    await expect
      .element(screen.getByRole('textbox', { name: '1행 목록' }))
      .toHaveValue(FORMATTED_TEXT);
    await userEvent.keyboard('abc');
    await expect.poll(() => server.value(2)).toBe(`${FORMATTED_TEXT}abc`);
    server.provider.destroy();
  });

  it('목록이 있는 셀도 방향키로 선택하면 행 전체 높이로 표시하고 바로 입력된다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const box = boxOf(screen.getByText('진입한다').element());
    await userEvent.click(fieldOf(screen, EMPTY_CELL));
    await userEvent.keyboard('{ArrowRight}');
    await expectFullSelection(box);
    await expect.poll(() => document.activeElement?.tagName).toBe('DIV');
    await userEvent.keyboard('abc');
    await expect.poll(() => server.value(2)).toBe(`${FORMATTED_TEXT}abc`);
    expect(server.value(1)).toBe('');
    server.provider.destroy();
  });

  it('줄이 늘거나 줄면 같은 행의 선택 높이도 함께 바뀐다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const field = fieldOf(screen, EMPTY_CELL);
    const box = boxOf(field);
    const before = box.clientHeight;
    await userEvent.fill(field, `${LONG_TEXT}\n${LONG_TEXT}`);
    await expect.poll(() => box.clientHeight).toBeGreaterThan(before);
    await expectFullSelection(box);
    await userEvent.fill(field, '짧은 글');
    await expect.poll(() => box.clientHeight).toBe(before);
    await expectFullSelection(box);
    server.provider.destroy();
  });
});
