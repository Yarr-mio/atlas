import { HocuspocusProvider } from '@hocuspocus/provider';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
  setQaTcCell,
} from '@polaris/doc-model';
import { qaTcCollabName } from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { QaTcPanelHost } from '@/features/qa/testing/qa-tc-panel-host';
import { createQueryClient } from '@/shared/query/query-client';

function seed(qaCaseId: string, content = defaultQaTcContent()) {
  const doc = qaTcDocFromContent(content);
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider, content };
}

async function renderPanel(qaCaseId: string) {
  const screen = await render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <QaTcPanelHost qaCaseId={qaCaseId} collabUrl={inject('collabUrl')} />
      </QueryClientProvider>
    </StrictMode>,
  );
  await expect
    .element(screen.getByRole('textbox', { name: '1행 이름' }))
    .toBeVisible();
  return screen;
}

describe('TC 상세 패널 배치', () => {
  it('연결이 없으면 연결 제목과 빈 안내를 숨긴다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    const panel = screen.getByRole('complementary');
    await expect
      .element(panel.getByRole('button', { name: '연결 추가' }))
      .toBeVisible();
    expect(panel.getByRole('heading', { name: '연결' }).query()).toBeNull();
    expect(panel.getByText('연결된 항목이 없습니다').query()).toBeNull();
    server.provider.destroy();
  });

  it('결과가 실패면 헤더 실패 라벨과 버그 리포트 버튼을 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    await screen.getByRole('button', { name: '실패' }).click();
    const panel = screen.getByRole('complementary');
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows[0]!.result)
      .toBe('fail');
    await expect
      .poll(() => panel.element().querySelector('header')?.textContent)
      .toContain('실패');
    const bug = panel.getByRole('button', { name: '버그 리포트 쓰기' });
    await expect.element(bug).toBeVisible();
    const link = panel.getByRole('button', { name: '연결 추가' }).element();
    expect(
      link.compareDocumentPosition(bug.element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    server.provider.destroy();
  });

  it('환경별 결과가 실패면 버그 리포트 버튼을 보인다', async () => {
    const id = crypto.randomUUID();
    const content = defaultQaTcContent();
    const sheet = content.sheets[0]!;
    const columnId = crypto.randomUUID();
    sheet.columns.push({
      id: columnId,
      label: '',
      title: 'iPhone',
      kind: 'env_result',
    });
    const server = seed(id, content);
    setQaTcCell(server.doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      columnId,
      value: 'fail',
    });
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    await expect
      .element(
        screen
          .getByRole('complementary')
          .getByRole('button', { name: '버그 리포트 쓰기' }),
      )
      .toBeVisible();
    server.provider.destroy();
  });

  it('버그 리포트 쓰기를 누르면 현재 화면에서 모달을 열고 TC를 연결한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderPanel(id);
    await screen.getByRole('button', { name: '1 상세 보기' }).click();
    await screen.getByRole('button', { name: '실패' }).click();
    await screen.getByRole('button', { name: '버그 리포트 쓰기' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '버그 리포트' }))
      .toBeVisible();
    await expect.element(screen.getByLabelText('TC-01')).toBeVisible();
    server.provider.destroy();
  });
});
