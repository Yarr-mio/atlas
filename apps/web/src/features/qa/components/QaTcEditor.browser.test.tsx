import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  addQaTcColumn,
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import {
  CollabSignalType,
  QA_TC_COLUMN_LIMIT,
  qaTcCollabName,
  type QaTcContent,
} from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { QA_TC_REJECTED_TEXT } from '@/features/qa/lib/qa-tc-view';

function seed(qaCaseId: string, content: QaTcContent = defaultQaTcContent()) {
  const doc = qaTcDocFromContent(content);
  const provider = new HocuspocusProvider({
    url: inject('collabUrl'),
    name: qaTcCollabName(qaCaseId),
    document: doc,
  });
  return { doc, provider, content };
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

function cell(
  screen: Awaited<ReturnType<typeof render>>,
  client: string,
  name: string,
) {
  return screen.getByTestId(client).getByRole('textbox', { name });
}

describe('TC 시트 협업 화면', () => {
  it('StrictMode에서 기본 표가 보이고 셀 입력이 문서에 반영된다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    const input = cell(screen, 'client-a', '1행 테스트 항목');
    await expect.element(input).toBeVisible();
    await expect
      .element(screen.getByRole('tab', { name: '시트1' }))
      .toBeVisible();
    await userEvent.fill(input, '로그인 확인');
    await expect
      .poll(() => {
        const sheet = projectQaTc(server.doc).sheets[0]!;
        return sheet.rows[0]!.cells[sheet.columns[0]!.id];
      })
      .toBe('로그인 확인');
    await expect.element(screen.getByText('반영됨')).toBeVisible();
    server.provider.destroy();
  });

  it('두 클라이언트가 서로 다른 셀을 고쳐도 둘 다 남고 같은 셀은 한 값으로 모인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, false, true);
    const a = cell(screen, 'client-a', '1행 테스트 항목');
    const b = cell(screen, 'client-b', '1행 절차');
    await expect.element(a).toBeVisible();
    await expect.element(b).toBeVisible();
    await userEvent.fill(a, '왼쪽 셀');
    await userEvent.fill(b, '오른쪽 셀');
    await expect
      .element(cell(screen, 'client-b', '1행 테스트 항목'))
      .toHaveValue('왼쪽 셀');
    await expect
      .element(cell(screen, 'client-a', '1행 절차'))
      .toHaveValue('오른쪽 셀');

    await userEvent.fill(
      cell(screen, 'client-a', '2행 테스트 항목'),
      '같은 셀 A',
    );
    await userEvent.fill(
      cell(screen, 'client-b', '2행 테스트 항목'),
      '같은 셀 B',
    );
    await expect
      .poll(() => {
        const left = cell(
          screen,
          'client-a',
          '2행 테스트 항목',
        ).element() as HTMLTextAreaElement;
        const right = cell(
          screen,
          'client-b',
          '2행 테스트 항목',
        ).element() as HTMLTextAreaElement;
        return left.value === right.value ? left.value : '';
      })
      .toMatch(/^같은 셀 [AB]$/);
    server.provider.destroy();
  });

  it('읽기 전용이면 입력을 막고 추가와 삭제 버튼을 숨긴다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, true);
    const input = cell(screen, 'client-a', '1행 테스트 항목');
    await expect.element(input).toHaveAttribute('readonly');
    await expect.element(screen.getByText('읽기 전용')).toBeVisible();
    expect(screen.getByRole('button', { name: '행 추가' }).query()).toBeNull();
    expect(screen.getByRole('button', { name: '1행 삭제' }).query()).toBeNull();
    server.provider.destroy();
  });

  it('모의 저장 거절 신호에 TC 전용 문구를 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await expect
      .element(cell(screen, 'client-a', '1행 테스트 항목'))
      .toBeVisible();
    server.provider.sendStateless(
      JSON.stringify({
        type: CollabSignalType.enum.store_rejected,
        paths: ['content'],
      }),
    );
    await expect.element(screen.getByText(QA_TC_REJECTED_TEXT)).toBeVisible();
    expect(
      screen
        .getByText(
          '변경을 저장하지 못했습니다. 마지막 편집을 되돌리면 다시 저장됩니다.',
        )
        .query(),
    ).toBeNull();
    server.provider.destroy();
  });

  it('삭제는 확인 창을 거치고 마지막 행과 열도 삭제할 수 있다', async () => {
    const id = crypto.randomUUID();
    const content = defaultQaTcContent();
    content.sheets[0]!.rows = content.sheets[0]!.rows.slice(0, 1);
    content.sheets[0]!.columns = content.sheets[0]!.columns.slice(0, 1);
    const server = seed(id, content);
    const screen = await renderEditors(id);
    await screen.getByRole('button', { name: '1행 삭제' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '행 삭제' }))
      .toBeVisible();
    await screen.getByRole('button', { name: '취소' }).click();
    expect(projectQaTc(server.doc).sheets[0]!.rows).toHaveLength(1);

    await screen.getByRole('button', { name: '1행 삭제' }).click();
    await screen.getByRole('button', { name: '삭제', exact: true }).click();
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.rows.length)
      .toBe(0);

    await screen.getByRole('button', { name: '테스트 항목 열 삭제' }).click();
    await screen.getByRole('button', { name: '삭제', exact: true }).click();
    await expect
      .poll(() => projectQaTc(server.doc).sheets[0]!.columns.length)
      .toBe(0);
    await expect
      .element(screen.getByRole('button', { name: '행 추가' }))
      .toBeEnabled();
    await expect
      .element(screen.getByRole('button', { name: '열 추가' }))
      .toBeEnabled();
    server.provider.destroy();
  });

  it('열 상한에 닿으면 안내를 보인다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const sheetId = projectQaTc(server.doc).sheets[0]!.id;
    for (let index = 3; index < QA_TC_COLUMN_LIMIT; index += 1) {
      addQaTcColumn(server.doc, { sheetId, id: crypto.randomUUID() });
    }
    const screen = await renderEditors(id);
    await screen.getByRole('button', { name: '열 추가' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent(`열은 ${QA_TC_COLUMN_LIMIT}개까지입니다.`);
    server.provider.destroy();
  });

  it('다른 접속의 작성 위치를 셀에 표시한다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, false, true);
    const other = cell(screen, 'client-b', '1행 테스트 항목');
    await expect.element(other).toBeVisible();
    await userEvent.click(other);
    await expect
      .element(
        screen.getByTestId('client-a').getByRole('table').getByText(/팀원/),
      )
      .toBeVisible();
    server.provider.destroy();
  });
});
