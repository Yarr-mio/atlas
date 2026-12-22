import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import {
  QA_TC_ROW_LIMIT,
  qaTcCollabName,
  type QaTcContent,
} from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import {
  xlsxFile,
  type XlsxFixtureSheet,
} from '@/features/qa/testing/xlsx-fixture';

function seed(qaCaseId: string, content: QaTcContent = defaultQaTcContent()) {
  const doc = qaTcDocFromContent(content);
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider };
}

async function renderEditors(qaCaseId: string, readOnly = false, two = false) {
  return render(
    <StrictMode>
      <div data-testid="client-a">
        <QaTcEditor
          qaCaseId={qaCaseId}
          readOnly={readOnly}
          collabUrl={inject('collabUrl')}
        />
      </div>
      {two && (
        <div data-testid="client-b">
          <QaTcEditor
            qaCaseId={qaCaseId}
            readOnly={false}
            collabUrl={inject('collabUrl')}
          />
        </div>
      )}
    </StrictMode>,
  );
}

async function upload(
  screen: Awaited<ReturnType<typeof render>>,
  sheets: XlsxFixtureSheet[],
  name = 'tc.xlsx',
) {
  await userEvent.upload(
    screen.getByLabelText('xlsx 파일').first(),
    xlsxFile(sheets, name),
  );
}

const RESULT_TITLE = '결과';

const NORMAL: XlsxFixtureSheet = {
  name: '한글 업로드',
  rows: [
    ['테스트 항목', '절차', '결과', '비고'],
    ['로그인 확인', '아이디 입력', '성공', '한글 비고'],
    ['로그아웃', '버튼 클릭', '실패', ''],
  ],
};

describe('TC 시트 xlsx 업로드', () => {
  it('정상 파일을 미리 보고 새 시트로 추가하며 기존 시트는 유지한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await expect
      .element(screen.getByRole('button', { name: 'xlsx 업로드' }))
      .toBeVisible();
    await upload(screen, [NORMAL]);
    const dialog = screen.getByRole('dialog', { name: 'xlsx 업로드' });
    await expect.element(dialog).toBeVisible();
    await expect
      .element(dialog.getByRole('heading', { name: /^한글 업로드/ }))
      .toBeVisible();
    await expect.element(dialog.getByText('로그인 확인')).toBeVisible();
    expect(projectQaTc(server.doc).sheets).toHaveLength(1);

    await dialog.getByRole('button', { name: '가져오기' }).click();
    await expect
      .element(screen.getByRole('tab', { name: '한글 업로드' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(screen.getByRole('textbox', { name: '1행 테스트 항목' }))
      .toHaveValue('로그인 확인');
    const sheets = projectQaTc(server.doc).sheets;
    expect(sheets.map((sheet) => sheet.name)).toEqual(['시트1', '한글 업로드']);
    expect(sheets[1]!.rows[0]!.result).toBe('pass');
    expect(sheets[1]!.rows[0]!.note).toBe('한글 비고');
    expect(sheets[1]!.rows[1]!.result).toBe('fail');

    await userEvent.fill(
      screen.getByRole('textbox', { name: '1행 테스트 항목' }),
      '수정한 항목',
    );
    await expect
      .poll(() => {
        const sheet = projectQaTc(server.doc).sheets[1]!;
        return sheet.rows[0]!.cells[sheet.columns[0]!.id];
      })
      .toBe('수정한 항목');
    server.provider.destroy();
  });

  it('여러 시트를 각각 새 시트로 추가하고 다른 접속자에게도 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, false, true);
    const a = screen.getByTestId('client-a');
    const b = screen.getByTestId('client-b');
    await expect.element(b.getByRole('tab', { name: '시트1' })).toBeVisible();
    await userEvent.upload(
      a.getByLabelText('xlsx 파일'),
      xlsxFile([
        { name: '첫째 시트', rows: [['항목'], ['첫 내용']] },
        {
          name: '둘째 시트',
          hidden: 'hidden',
          rows: [['항목'], ['숨긴 내용']],
        },
        { name: '차트 시트', chart: true, rows: [] },
      ]),
    );
    await screen
      .getByRole('dialog', { name: 'xlsx 업로드' })
      .getByRole('button', { name: '가져오기' })
      .click();
    await expect
      .element(b.getByRole('tab', { name: '첫째 시트' }))
      .toBeVisible();
    await expect
      .element(b.getByRole('tab', { name: '둘째 시트' }))
      .toBeVisible();
    expect(b.getByRole('tab', { name: '차트 시트' }).query()).toBeNull();
    expect(projectQaTc(server.doc).sheets.map((sheet) => sheet.name)).toEqual([
      '시트1',
      '첫째 시트',
      '둘째 시트',
    ]);
    server.provider.destroy();
  });

  it('머리글 2줄 선택으로 환경별 결과 3개 열을 일반 열로 보존한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await expect
      .element(screen.getByRole('button', { name: 'xlsx 업로드' }))
      .toBeVisible();
    await upload(screen, [
      {
        name: '환경별',
        rows: [
          ['TC', '결과', '', ''],
          ['번호', '안드로이드', '폴드', 'iOS'],
          ['로그인', '성공', '실패', '진행 중'],
          ['', '하위 안드로이드', '하위 폴드', '하위 iOS'],
        ],
        merges: ['B1:D1', 'A1:A2'],
      },
    ]);
    const dialog = screen.getByRole('dialog', { name: 'xlsx 업로드' });
    await expect.element(dialog).toBeVisible();
    await dialog.getByRole('combobox', { name: '머리글 줄 수' }).click();
    await screen.getByRole('option', { name: '2줄' }).click();
    for (const name of ['결과 안드로이드', '결과 폴드', '결과 iOS']) {
      await expect
        .element(
          dialog.getByRole('table').getByRole('cell', { name, exact: true }),
        )
        .toBeVisible();
      expect(dialog.getByRole('checkbox', { name }).query()).toBeNull();
    }
    await dialog.getByRole('button', { name: '가져오기' }).click();
    await expect.poll(() => projectQaTc(server.doc).sheets.length).toBe(2);
    const sheet = projectQaTc(server.doc).sheets[1]!;
    expect(sheet.columns.map((column) => column.title)).toEqual([
      'TC',
      '결과 안드로이드',
      '결과 폴드',
      '결과 iOS',
    ]);
    const values = (title: string) => {
      const column = sheet.columns.find((item) => item.title === title)!;
      return sheet.rows.map((row) => row.cells[column.id] ?? '');
    };
    expect(values('결과 안드로이드')).toEqual(['성공', '하위 안드로이드']);
    expect(values('결과 폴드')).toEqual(['실패', '하위 폴드']);
    expect(values('결과 iOS')).toEqual(['진행 중', '하위 iOS']);
    expect(values('TC')).toEqual(['로그인', '']);
    server.provider.destroy();
  });

  it('알 수 없는 결과 값은 미리보기에 안내하고 일반 열로 원문을 보존한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await expect
      .element(screen.getByRole('button', { name: 'xlsx 업로드' }))
      .toBeVisible();
    await upload(screen, [
      {
        name: '보류 결과',
        rows: [
          ['항목', '결과'],
          ['하나', '보류'],
        ],
      },
    ]);
    const dialog = screen.getByRole('dialog', { name: 'xlsx 업로드' });
    await expect
      .element(dialog.getByText(/알 수 없는 값이 있어 일반 열로/))
      .toBeVisible();
    await dialog.getByRole('button', { name: '가져오기' }).click();
    await expect.poll(() => projectQaTc(server.doc).sheets.length).toBe(2);
    const sheet = projectQaTc(server.doc).sheets[1]!;
    const column = sheet.columns.find((item) => item.title === RESULT_TITLE)!;
    expect(sheet.rows[0]!.cells[column.id]).toBe('보류');
    server.provider.destroy();
  });

  it('빈 파일, 손상 파일, 다른 확장자는 안내하고 반영하지 않는다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await expect
      .element(screen.getByRole('button', { name: 'xlsx 업로드' }))
      .toBeVisible();
    await userEvent.upload(
      screen.getByLabelText('xlsx 파일'),
      new File([], 'empty.xlsx'),
    );
    await expect
      .element(screen.getByText('빈 파일은 가져올 수 없습니다.'))
      .toBeVisible();
    await userEvent.upload(
      screen.getByLabelText('xlsx 파일'),
      new File(['broken workbook'], 'broken.xlsx'),
    );
    await expect.element(screen.getByText(/손상된 파일/)).toBeVisible();
    await upload(screen, [NORMAL], 'tc.csv');
    await expect
      .element(screen.getByText('.xlsx만 가져올 수 있습니다.'))
      .toBeVisible();
    expect(projectQaTc(server.doc).sheets).toHaveLength(1);
    server.provider.destroy();
  });

  it('상한을 넘으면 가져오기를 막고 안내한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await expect
      .element(screen.getByRole('button', { name: 'xlsx 업로드' }))
      .toBeVisible();
    await upload(screen, [
      {
        name: '많은 행',
        rows: [
          ['항목'],
          ...Array.from({ length: QA_TC_ROW_LIMIT + 1 }, (_, index) => [
            `행 ${index}`,
          ]),
        ],
      },
    ]);
    const dialog = screen.getByRole('dialog', { name: 'xlsx 업로드' });
    await expect
      .element(
        dialog.getByText('가져올 내용이 상한을 넘어 적용하지 않았습니다.'),
      )
      .toBeVisible();
    await expect
      .element(dialog.getByRole('button', { name: '가져오기' }))
      .toBeDisabled();
    expect(projectQaTc(server.doc).sheets).toHaveLength(1);
    server.provider.destroy();
  });

  it('편집 권한이 없으면 업로드 버튼이 없다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, true);
    await expect
      .element(screen.getByRole('tab', { name: '시트1' }))
      .toBeVisible();
    expect(
      screen.getByRole('button', { name: 'xlsx 업로드' }).query(),
    ).toBeNull();
    server.provider.destroy();
  });
});
