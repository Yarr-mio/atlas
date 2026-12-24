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
import { expect, inject, onTestFinished } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcPanelHost } from '@/features/qa/testing/qa-tc-panel-host';
import { createQueryClient } from '@/shared/query/query-client';

const CELL = '1행 테스트 항목';
export const SLASH_TITLE = '테스트 항목 열 제목';

/** 한글 입력기의 조합 중 상태, 확정 전까지 저장되지 않음 */
export function composeText(text: string) {
  return cdp().send('Input.imeSetComposition', {
    text,
    selectionStart: text.length,
    selectionEnd: text.length,
  });
}

export function seedSlashCell(cell?: string) {
  const id = crypto.randomUUID();
  const doc = qaTcDocFromContent(defaultQaTcContent());
  const sheet = projectQaTc(doc).sheets[0]!;
  const target = {
    sheetId: sheet.id,
    rowId: sheet.rows[0]!.id,
    columnId: sheet.columns[0]!.id,
  };
  if (cell !== undefined) {
    setQaTcCell(doc, { ...target, value: cell });
  }
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(id),
    document: doc,
  });
  onTestFinished(() => provider.destroy());
  return {
    id,
    write: (value: string) => setQaTcCell(doc, { ...target, value }),
    cell: () =>
      projectQaTc(doc).sheets[0]!.rows[0]!.cells[target.columnId] ?? '',
    column: () => projectQaTc(doc).sheets[0]!.columns[0]!,
  };
}

export async function openSlashPage(id: string) {
  const screen = await render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <QaTcPanelHost qaCaseId={id} collabUrl={inject('collabUrl')} />
      </QueryClientProvider>
    </StrictMode>,
  );
  await expect
    .element(screen.getByRole('textbox', { name: CELL }))
    .toBeVisible();
  return {
    screen,
    cell: screen.getByRole('textbox', { name: CELL }),
    menu: screen.getByRole('listbox', { name: '칸 메뉴' }),
  };
}

export async function openSlashPanel(id: string) {
  const page = await openSlashPage(id);
  await page.screen.getByRole('button', { name: '1 상세 보기' }).click();
  const panel = page.screen.getByRole('complementary');
  const field = panel.getByRole('textbox', { name: '테스트 항목' });
  await userEvent.click(field);
  return { ...page, panel, field };
}
