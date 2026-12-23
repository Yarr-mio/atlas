import { HocuspocusProvider } from '@hocuspocus/provider';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  addQaTcEnvColumn,
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import { mentionToken, qaTcCollabName } from '@polaris/schema';
import { StrictMode } from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  inject,
  it,
  vi,
} from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { createQueryClient } from '@/shared/query/query-client';

const SHEET_NAME = '시트 이름';
const EXISTING_TEXT = '기존 내용';
const NOTE_FIELD = '1행 비고';
const NAME_FIELD = '1행 이름';

function storedText(doc: Parameters<typeof projectQaTc>[0], name: string) {
  const row = projectQaTc(doc).sheets[0]!.rows[0]!;
  if (name === NOTE_FIELD) {
    return row.note;
  }
  if (name === NAME_FIELD) {
    return row.name;
  }
  const sheet = projectQaTc(doc).sheets[0]!;
  return row.cells[sheet.columns[0]!.id] ?? '';
}
const FIRST = '01900000-0000-7000-8000-000000000001';
const SECOND = '01900000-0000-7000-8000-000000000002';
const MEMBERS = [
  { userId: FIRST, name: '김하늘', email: 'sky1@example.com' },
  { userId: SECOND, name: '김하늘', email: 'sky2@example.com' },
  {
    userId: '01900000-0000-7000-8000-000000000003',
    name: '이바다',
    email: 'sea@example.com',
  },
].map((member) => ({ ...member, avatarUrl: null, role: 'member' }));

const originalFetch = window.fetch.bind(window);
let memberRequests = 0;

beforeEach(() => {
  memberRequests = 0;
  window.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes('/workspaces/') && url.endsWith('/members')) {
      memberRequests += 1;
      return Promise.resolve(
        new Response(JSON.stringify({ items: MEMBERS }), {
          headers: { 'content-type': 'application/json' },
        }),
      );
    }
    return originalFetch(input, init);
  };
});

afterEach(() => {
  window.fetch = originalFetch;
  vi.restoreAllMocks();
});

function seed(qaCaseId: string, value = '', env = false) {
  const content = defaultQaTcContent();
  const sheet = content.sheets[0]!;
  sheet.rows[0]!.cells[sheet.columns[0]!.id] = value;
  sheet.rows[0]!.note = value;
  sheet.rows[0]!.name = value;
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
        ws="atlas"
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
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

async function edit(target: HTMLElement) {
  await userEvent.dblClick(target);
  await expect.poll(() => document.activeElement).toBe(target);
}

describe('TC 담당자 태그 앞 글자', () => {
  it('편집 중 앞 글자 뒤에 @를 입력해도 앞 글자를 유지한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = field(screen, '1행 테스트 항목');
    await edit(target);
    await userEvent.keyboard('여기 확인해 주세요 ');
    await userEvent.keyboard('@');
    await expect.poll(() => target.value).toBe('여기 확인해 주세요 @');
    server.provider.destroy();
  });

  it('선택 상태에서 기존 글자가 있는 칸에 @를 입력해도 기존 글자를 유지한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id, '여기 확인해 주세요 ');
    const screen = await renderEditor(id);
    const target = field(screen, '1행 테스트 항목');
    await userEvent.click(target);
    await userEvent.keyboard('@');
    await expect.poll(() => target.value).toBe('여기 확인해 주세요 @');
    await expect
      .element(screen.getByRole('listbox', { name: '멘션할 팀원' }))
      .toBeVisible();
    press(target, { key: 'Enter' });
    await expect
      .poll(() => storedCell(server.doc))
      .toBe(`여기 확인해 주세요 ${mentionToken('김하늘', FIRST)} `);
    server.provider.destroy();
  });
});

describe('TC 선택 상태 입력', () => {
  it.each([
    ['1행 테스트 항목', ' '],
    ['1행 테스트 항목', '추가'],
    ['1행 비고', ' '],
    ['1행 이름', '추가'],
  ])(
    '선택 상태의 %s에 %s 입력을 하면 기존 내용 뒤에 덧붙인다',
    async (name, typed) => {
      const id = crypto.randomUUID();
      const server = seed(id, EXISTING_TEXT);
      const screen = await renderEditor(id);
      const target = field(screen, name);
      await expect.poll(() => target.value).toBe(EXISTING_TEXT);
      await userEvent.click(target);
      await userEvent.keyboard(typed);
      await expect.poll(() => target.value).toBe(`${EXISTING_TEXT}${typed}`);
      await expect
        .poll(() => storedText(server.doc, name))
        .toBe(`${EXISTING_TEXT}${typed}`);
      server.provider.destroy();
    },
  );
});

describe('TC 담당자 태그', () => {
  it('일반 열에서 @ 입력 뒤 목록을 열고 방향키와 Enter로 고른 태그를 저장 표기로 저장한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    expect(memberRequests).toBe(0);
    const target = field(screen, '1행 테스트 항목');
    await edit(target);
    await userEvent.keyboard('@김');
    const list = screen.getByRole('listbox', { name: '멘션할 팀원' });
    await expect.element(list).toBeVisible();
    expect(memberRequests).toBeGreaterThan(0);
    expect(list.element().querySelectorAll('[role="option"]')).toHaveLength(2);
    await expect
      .poll(
        () =>
          list.element().querySelectorAll('[aria-selected="true"]')[0]
            ?.textContent,
      )
      .toContain('sky1@example.com');
    await userEvent.keyboard('{ArrowDown}');
    await expect
      .poll(
        () =>
          list.element().querySelector('[aria-selected="true"]')?.textContent,
      )
      .toContain('sky2@example.com');
    press(target, { key: 'Enter' });
    await expect
      .poll(() => storedCell(server.doc))
      .toBe(`${mentionToken('김하늘', SECOND)} `);
    await expect.element(list).not.toBeInTheDocument();
    expect(target.value).toBe('@김하늘 ');
    server.provider.destroy();
  });

  it('Esc는 목록만 닫고 입력한 글자를 유지하며 비고에서도 태그를 고를 수 있다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = field(screen, '1행 테스트 항목');
    await edit(target);
    await userEvent.keyboard('@김');
    await expect
      .element(screen.getByRole('listbox', { name: '멘션할 팀원' }))
      .toBeVisible();
    press(target, { key: 'Escape' });
    await expect
      .element(screen.getByRole('listbox', { name: '멘션할 팀원' }))
      .not.toBeInTheDocument();
    expect(target.value).toBe('@김');
    expect(document.activeElement).toBe(target);

    const note = field(screen, '1행 비고');
    await edit(note);
    await userEvent.keyboard('@이');
    await expect
      .element(screen.getByRole('listbox', { name: '멘션할 팀원' }))
      .toBeVisible();
    press(note, { key: 'Enter' });
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows[0]!.note)
      .toBe(`${mentionToken('이바다', MEMBERS[2]!.userId)} `);
    server.provider.destroy();
  });

  it.each(['1행 이름', '테스트 항목 열 제목', '시트 이름'])(
    '%s 칸에서는 @ 입력에 목록을 열지 않는다',
    async (name) => {
      const id = crypto.randomUUID();
      const server = seed(id);
      const screen = await renderEditor(id);
      if (name === SHEET_NAME) {
        await userEvent.dblClick(screen.getByRole('tab', { name: '시트1' }));
      }
      const target = field(screen, name);
      await edit(target);
      await userEvent.keyboard('@김');
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(
        screen.getByRole('listbox', { name: '멘션할 팀원' }).query(),
      ).toBeNull();
      expect(memberRequests).toBe(0);
      server.provider.destroy();
    },
  );

  it('한글 조합 중의 Enter는 후보를 고르지 않는다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditor(id);
    const target = field(screen, '1행 테스트 항목');
    await edit(target);
    await userEvent.keyboard('@김');
    await expect
      .element(screen.getByRole('listbox', { name: '멘션할 팀원' }))
      .toBeVisible();
    press(target, { key: 'Enter', isComposing: true });
    expect(storedCell(server.doc)).not.toContain('mention:');
    await expect
      .element(screen.getByRole('listbox', { name: '멘션할 팀원' }))
      .toBeVisible();
    server.provider.destroy();
  });
});
