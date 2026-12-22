import { HocuspocusProvider } from '@hocuspocus/provider';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import {
  QaTcColumnKind,
  qaTcCollabName,
  type QaTcContent,
} from '@polaris/schema';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';

function numberedContent(): QaTcContent {
  const content = defaultQaTcContent();
  const sheet = content.sheets[0]!;
  sheet.rows = ['TC1', 'TC3', 'TC5', 'TC7'].map((name) => ({
    id: crypto.randomUUID(),
    name,
    result: null,
    note: '',
    cells: {},
  }));
  return content;
}

function seed(qaCaseId: string, content: QaTcContent = numberedContent()) {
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

function names(doc: Parameters<typeof projectQaTc>[0]) {
  return projectQaTc(doc).sheets[0]!.rows.map((row) => row.name);
}

describe('TC 행 삭제와 번호 재배치 화면', () => {
  it('TC1 삭제와 중간 삭제 뒤 번호를 빈칸 없이 다시 매긴다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await screen.getByRole('button', { name: '1행 삭제' }).click();
    await screen.getByRole('button', { name: '삭제', exact: true }).click();
    await expect.poll(() => names(server.doc)).toEqual(['TC1', 'TC2', 'TC3']);

    await screen.getByRole('button', { name: '2행 삭제' }).click();
    await screen.getByRole('button', { name: '삭제', exact: true }).click();
    await expect.poll(() => names(server.doc)).toEqual(['TC1', 'TC2']);
    server.provider.destroy();
  });

  it('행 이동 손잡이와 위 / 아래 이동 메뉴가 없다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await expect
      .element(screen.getByRole('textbox', { name: '1행 이름' }))
      .toBeVisible();
    expect(
      screen.getByRole('button', { name: '1행 이동', exact: true }).query(),
    ).toBeNull();
    expect(
      screen.getByRole('menuitem', { name: '위로 이동' }).query(),
    ).toBeNull();
    expect(
      screen.getByRole('menuitem', { name: '아래로 이동' }).query(),
    ).toBeNull();
    server.provider.destroy();
  });

  it('읽기 전용이면 환경별 결과 + 버튼을 숨기고 상세 보기 버튼은 남긴다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id, true);
    await expect
      .element(screen.getByRole('textbox', { name: '1행 이름' }))
      .toBeVisible();
    expect(
      screen.getByRole('button', { name: '환경별 결과 +' }).query(),
    ).toBeNull();
    await expect
      .element(screen.getByRole('button', { name: 'TC1 상세 보기' }))
      .toBeVisible();
    server.provider.destroy();
  });
});

describe('TC 환경별 결과 열 화면', () => {
  it('환경별 결과 열을 추가하고 같은 이름의 중복 추가를 막는다', async () => {
    const id = crypto.randomUUID();
    const server = seed(id);
    const screen = await renderEditors(id);
    await screen.getByRole('button', { name: '환경별 결과 +' }).click();
    await screen.getByRole('button', { name: 'iPhone', exact: true }).click();
    await expect
      .poll(() =>
        projectQaTc(server.doc).sheets[0]!.columns.map((column) => column.kind),
      )
      .toEqual([undefined, undefined, undefined, 'env_result']);
    await expect
      .element(screen.getByRole('combobox', { name: '1행 iPhone 결과' }))
      .toBeVisible();

    await screen.getByRole('button', { name: '환경별 결과 +' }).click();
    await userEvent.fill(
      screen.getByRole('textbox', { name: '환경 이름 직접 입력' }),
      ' IPHONE ',
    );
    await screen.getByRole('button', { name: '추가', exact: true }).click();
    await expect
      .element(screen.getByText('같은 이름의 환경별 결과 열이 이미 있습니다.'))
      .toBeVisible();
    expect(
      projectQaTc(server.doc).sheets[0]!.columns.filter(
        (column) => column.kind === QaTcColumnKind.envResult,
      ),
    ).toHaveLength(1);
    server.provider.destroy();
  });
});
