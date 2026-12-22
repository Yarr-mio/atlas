import { HocuspocusProvider } from '@hocuspocus/provider';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  addQaTcEnvColumn,
  addQaTcSheet,
  defaultQaTcContent,
  deleteQaTcRows,
  moveQaTcRow,
  projectQaTc,
  qaTcDocFromContent,
  setQaTcCell,
} from '@polaris/doc-model';
import { mentionToken, qaTcCollabName } from '@polaris/schema';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcPanelHost } from '@/features/qa/testing/qa-tc-panel-host';
import { newQaTcSheetInput } from '@/features/qa/lib/qa-tc-view';
import { createQueryClient } from '@/shared/query/query-client';

const MEMBER = {
  userId: '01900000-0000-7000-8000-000000000001',
  name: '김하늘',
  email: 'sky@example.com',
  avatarUrl: null,
  role: 'member',
};

const originalFetch = window.fetch.bind(window);

beforeEach(() => {
  window.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes('/workspaces/') && url.endsWith('/members')) {
      return Promise.resolve(
        new Response(JSON.stringify({ items: [MEMBER] }), {
          headers: { 'content-type': 'application/json' },
        }),
      );
    }
    return originalFetch(input, init);
  };
});

afterEach(() => {
  window.fetch = originalFetch;
});

function seed(qaCaseId: string, content = defaultQaTcContent()) {
  const doc = qaTcDocFromContent(content);
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider, content };
}

function addEnv(
  doc: ReturnType<typeof seed>['doc'],
  sheetId: string,
  name: string,
) {
  const id = crypto.randomUUID();
  addQaTcEnvColumn(doc, { sheetId, id, name });
  return id;
}

async function renderPanel(
  qaCaseId: string,
  options: { readOnly?: boolean; panelSheet?: string; panelRow?: string } = {},
) {
  const screen = await render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <QaTcPanelHost
          qaCaseId={qaCaseId}
          collabUrl={inject('collabUrl')}
          readOnly={options.readOnly}
          panelSheet={options.panelSheet}
          panelRow={options.panelRow}
        />
      </QueryClientProvider>
    </StrictMode>,
  );
  await expect
    .element(screen.getByRole('textbox', { name: '1행 이름' }))
    .toBeVisible();
  return screen;
}

describe('TC 상세 패널', () => {
  it('열기 버튼은 셀 선택을 시작하지 않고 패널을 연다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id);
    const open = screen.getByRole('button', { name: '1 상세 보기' });
    await open.click();
    await expect
      .element(screen.getByRole('complementary', { name: '1' }))
      .toBeVisible();
    const nameCell = screen.getByRole('textbox', { name: '1행 이름' });
    expect(nameCell.element().closest('[data-tc-selected]')).toBeNull();
    await userEvent.click(nameCell);
    expect(nameCell.element().closest('[data-tc-selected]')).not.toBeNull();
    server.provider.destroy();
  });

  it('키보드로 열고 Esc와 닫기 뒤 열기 버튼으로 포커스를 돌린다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id);
    const open = screen.getByRole('button', { name: '1 상세 보기' });
    open.element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('complementary')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect
      .element(screen.getByRole('complementary'))
      .not.toBeInTheDocument();
    expect(document.activeElement).toBe(open.element());
    await open.click();
    await screen.getByRole('button', { name: '패널 닫기' }).click();
    await expect
      .element(screen.getByRole('complementary'))
      .not.toBeInTheDocument();
    expect(document.activeElement).toBe(open.element());
    server.provider.destroy();
  });

  it('터치 환경 표시용 클래스가 있고 열린 행은 선택 배경이다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id);
    const open = screen.getByRole('button', { name: '1 상세 보기' });
    expect(open.element().className).toContain(
      '[@media(hover:none)]:opacity-100',
    );
    await open.click();
    const row = open.element().closest('tr');
    expect(row?.className).toContain('bg-surface-selected');
    server.provider.destroy();
  });

  it('패널에서 이름과 결과를 고치고 표와 문서에 반영한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    await userEvent.fill(
      screen.getByRole('textbox', { name: '행 이름' }),
      'TC1',
    );
    await screen.getByRole('button', { name: '성공' }).click();
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows[0]!.name)
      .toBe('TC1');
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows[0]!.result)
      .toBe('pass');
    await expect
      .element(screen.getByRole('textbox', { name: '1행 이름' }))
      .toHaveValue('TC1');
    server.provider.destroy();
  });

  it('시트 탭을 바꾸면 패널을 닫는다', async () => {
    const id = crypto.randomUUID();
    const content = defaultQaTcContent();
    const server = seed(id, content);
    addQaTcSheet(server.doc, newQaTcSheetInput('시트2'));
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    await expect.element(screen.getByRole('complementary')).toBeVisible();
    await screen.getByRole('tab', { name: '시트2' }).click();
    await expect
      .element(screen.getByRole('complementary'))
      .not.toBeInTheDocument();
    server.provider.destroy();
  });

  it('결과 열이 숨겨지면 패널에서도 결과를 숨긴다', async () => {
    const id = crypto.randomUUID();
    const content = defaultQaTcContent();
    const server = seed(id, content);
    const sheetId = content.sheets[0]!.id;
    addEnv(server.doc, sheetId, 'iPhone');
    addEnv(server.doc, sheetId, 'Android');
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    expect(screen.getByRole('group', { name: '결과' }).query()).toBeNull();
    await expect
      .element(screen.getByRole('heading', { name: '환경별 결과' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: 'Android 결과' }))
      .toBeVisible();
    expect(
      screen.getByRole('group', { name: 'iPhone 결과' }).query(),
    ).toBeNull();
    await screen.getByRole('button', { name: 'iPhone 결과' }).click();
    await expect
      .element(screen.getByRole('group', { name: 'iPhone 결과' }))
      .toBeVisible();
    server.provider.destroy();
  });

  it('삭제한 행은 삭제 안내를 보인다', async () => {
    const id = crypto.randomUUID();
    const content = defaultQaTcContent();
    const sheet = content.sheets[0]!;
    const rowId = sheet.rows[0]!.id;
    const server = seed(id, content);
    const screen = await renderPanel(id, {
      panelSheet: sheet.id,
      panelRow: rowId,
    });
    await expect.element(screen.getByRole('complementary')).toBeVisible();
    deleteQaTcRows(server.doc, { sheetId: sheet.id, rowIds: [rowId] });
    await expect
      .element(
        screen.getByRole('heading', { name: '삭제된 테스트 케이스입니다' }),
      )
      .toBeVisible();
    server.provider.destroy();
  });

  it('읽기 전용이면 패널에서 수정하지 못한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id, { readOnly: true });
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    await expect
      .element(screen.getByRole('textbox', { name: '행 이름' }))
      .toHaveAttribute('readonly');
    expect(screen.getByRole('group', { name: '결과' }).query()).toBeNull();
    server.provider.destroy();
  });

  it('행을 옮겨도 같은 행 패널을 유지하고 멘션 태그를 보인다', async () => {
    const id = crypto.randomUUID();
    const content = defaultQaTcContent();
    const sheet = content.sheets[0]!;
    const first = sheet.rows[0]!;
    const second = sheet.rows[1]!;
    sheet.rows[0]!.note = `${mentionToken(MEMBER.name, MEMBER.userId)} 확인`;
    const server = seed(id, content);
    const screen = await renderPanel(id, {
      panelSheet: sheet.id,
      panelRow: first.id,
    });
    await expect.element(screen.getByRole('complementary')).toBeVisible();
    moveQaTcRow(server.doc, {
      sheetId: sheet.id,
      rowId: first.id,
      afterRowId: second.id,
    });
    await expect
      .element(screen.getByRole('complementary', { name: '2' }))
      .toBeVisible();
    await expect
      .poll(() =>
        screen
          .getByRole('complementary')
          .element()
          .querySelector('[data-qa-tc-mention-tag]')
          ?.textContent?.includes(MEMBER.name),
      )
      .toBe(true);
    server.provider.destroy();
  });

  it('알 수 없는 환경 결과는 원문과 확인 필요를 유지한다', async () => {
    const id = crypto.randomUUID();
    const content = defaultQaTcContent();
    const sheet = content.sheets[0]!;
    const server = seed(id, content);
    const columnId = addEnv(server.doc, sheet.id, 'iPhone');
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId,
      value: '보류',
    });
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    const panel = screen.getByRole('complementary');
    await expect.element(panel.getByText('보류')).toBeVisible();
    await expect.element(panel.getByText('확인 필요')).toBeVisible();
    server.provider.destroy();
  });
});
