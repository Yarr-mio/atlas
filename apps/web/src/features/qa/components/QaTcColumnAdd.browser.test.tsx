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
import { xlsxFile } from '@/features/qa/testing/xlsx-fixture';

const SHEET_NAME = '환경 시트';
const LAST_ENV_CELL = '1행 iOS 결과';

function seed(qaCaseId: string) {
  const doc = qaTcDocFromContent(defaultQaTcContent());
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider };
}

function firstRowLabels() {
  return [...document.querySelectorAll('[data-tc-row="0"][data-tc-col]')].map(
    (cell) => cell.querySelector('[aria-label]')?.getAttribute('aria-label'),
  );
}

describe('TC 시트 열 추가', () => {
  it('엑셀로 만든 환경별 결과 열이 있어도 + 로 추가한 열은 맨 끝에 들어간다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await render(
      <StrictMode>
        <QaTcEditor
          qaCaseId={id}
          readOnly={false}
          collabUrl={inject('collabUrl')}
        />
      </StrictMode>,
    );
    await userEvent.upload(
      screen.getByLabelText('xlsx 파일').first(),
      xlsxFile([
        {
          name: SHEET_NAME,
          rows: [
            ['테스트 항목', '절차', 'Android', 'iOS'],
            ['로그인 확인', '아이디 입력', '성공', '실패'],
          ],
        },
      ]),
    );
    await screen
      .getByRole('dialog', { name: 'xlsx 업로드' })
      .getByRole('button', { name: '가져오기' })
      .click();
    await expect
      .element(screen.getByRole('combobox', { name: LAST_ENV_CELL }))
      .toBeVisible();
    const imported = () =>
      projectQaTc(server.doc).sheets.find((sheet) => sheet.name === SHEET_NAME);
    await expect
      .poll(() => imported()?.columns.map((column) => column.title))
      .toEqual(['테스트 항목', '절차', 'Android', 'iOS']);
    const before = imported()!;
    const labels = firstRowLabels();
    const kept = labels.slice(0, labels.indexOf(LAST_ENV_CELL) + 1);
    expect(kept).toContain(LAST_ENV_CELL);

    const add = screen.getByRole('button', { name: '열 추가' });
    await add.click();
    await add.click();
    await expect.poll(() => imported()?.columns).toHaveLength(6);
    expect(imported()!.columns.slice(0, 4)).toEqual(before.columns);
    expect(imported()!.rows).toEqual(before.rows);
    await expect.poll(firstRowLabels).toHaveLength(labels.length + 2);
    expect(firstRowLabels().slice(0, kept.length)).toEqual(kept);
    server.provider.destroy();
  });
});
