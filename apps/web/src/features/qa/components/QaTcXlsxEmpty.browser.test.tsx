import { QueryClientProvider } from '@tanstack/react-query';
import {
  defaultQaTcContent,
  projectQaTc,
  qaTcDocFromContent,
} from '@polaris/doc-model';
import { HocuspocusProvider } from '@hocuspocus/provider';
import { qaTcCollabName } from '@polaris/schema';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaTcTab } from '@/features/qa/components/QaTcTab';
import { xlsxFile } from '@/features/qa/testing/xlsx-fixture';
import { createQueryClient } from '@/shared/query/query-client';
import { type ApiCall, HttpMethod, stubApi } from '@/shared/testing/stub-api';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TC가 없는 빈 상태의 xlsx 업로드', () => {
  it('TC를 만들고 가져온 시트를 추가하며 빈 기본 시트를 제거한다', async () => {
    const qaCaseId = crypto.randomUUID();
    let created = false;
    const workbook = {
      qaCaseId,
      version: 1,
      content: defaultQaTcContent(),
      collabName: `qa-tc:${qaCaseId}`,
      createdBy: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedBy: { userId: qaCaseId, name: '하늘' },
      updatedAt: '2026-12-10T00:00:00.000Z',
      updatedActorKind: 'user',
      updatedViaGrantId: null,
    };
    const stored = qaTcDocFromContent(workbook.content);
    const server = new HocuspocusProvider({
      url: inject('collabUrl'),
      name: qaTcCollabName(qaCaseId),
      document: stored,
    });
    await new Promise<void>((resolve) => {
      server.on('synced', () => resolve());
    });
    const calls = stubApi((call: ApiCall) => {
      if (call.path.endsWith('/tc-workbook')) {
        if (call.method === HttpMethod.Post) {
          created = true;
          return { body: workbook };
        }
        if (created) {
          return { body: workbook };
        }
        return {
          status: 404,
          body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
        };
      }
      return { body: {} };
    });
    const screen = await render(
      <QueryClientProvider client={createQueryClient()}>
        <QaTcTab
          ws="polaris"
          projectKey="ATLAS"
          projectId={crypto.randomUUID()}
          qaCaseId={qaCaseId}
          collabUrl={inject('collabUrl')}
          readOnly={false}
        />
      </QueryClientProvider>,
    );
    await expect.element(screen.getByText('아직 TC가 없습니다')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: 'xlsx 업로드' }))
      .toBeVisible();
    await userEvent.upload(
      screen.getByLabelText('xlsx 파일'),
      xlsxFile([
        {
          name: '빈 상태 업로드',
          rows: [
            ['테스트 항목', '결과'],
            ['한글 로그인', '성공'],
          ],
        },
      ]),
    );
    const dialog = screen.getByRole('dialog', { name: 'xlsx 업로드' });
    await expect
      .element(dialog.getByRole('heading', { name: /^빈 상태 업로드/ }))
      .toBeVisible();
    expect(
      calls.filter((call) => call.method === HttpMethod.Post),
    ).toHaveLength(0);
    await dialog.getByRole('button', { name: '가져오기' }).click();

    await expect
      .element(screen.getByRole('tab', { name: '빈 상태 업로드' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('textbox', { name: '1행 테스트 항목' }))
      .toHaveValue('한글 로그인');
    expect(screen.getByRole('tab', { name: '시트1' }).query()).toBeNull();
    await expect
      .poll(() => projectQaTc(stored).sheets.map((sheet) => sheet.name))
      .toEqual(['빈 상태 업로드']);
    server.destroy();
    expect(
      calls.filter(
        (call) =>
          call.method === HttpMethod.Post && call.path.endsWith('/tc-workbook'),
      ),
    ).toHaveLength(1);
  });

  it('업로드는 ⌘Z 한 번으로 되돌린다', async () => {
    const id = crypto.randomUUID();
    const doc = qaTcDocFromContent(defaultQaTcContent());
    const provider = new HocuspocusProvider({
      url: inject('collabUrl'),
      name: qaTcCollabName(id),
      document: doc,
    });
    const screen = await render(
      <QaTcEditor
        qaCaseId={id}
        readOnly={false}
        collabUrl={inject('collabUrl')}
      />,
    );
    await expect
      .element(screen.getByRole('button', { name: 'xlsx 업로드' }))
      .toBeVisible();
    await userEvent.upload(
      screen.getByLabelText('xlsx 파일'),
      xlsxFile([
        {
          name: '되돌릴 시트',
          rows: [['테스트 항목'], ['로그인']],
        },
      ]),
    );
    await screen
      .getByRole('dialog', { name: 'xlsx 업로드' })
      .getByRole('button', { name: '가져오기' })
      .click();
    await expect.poll(() => projectQaTc(doc).sheets.length).toBe(2);
    await screen.getByRole('textbox', { name: '1행 테스트 항목' }).click();
    await userEvent.keyboard('{Meta>}z{/Meta}');
    await expect.poll(() => projectQaTc(doc).sheets.length).toBe(1);
    provider.destroy();
  });

  it('빈 상태에서 읽기 전용이면 업로드 버튼이 없다', async () => {
    stubApi(() => ({
      status: 404,
      body: { detail: 'TC 통합 문서를 찾을 수 없습니다.' },
    }));
    const screen = await render(
      <QueryClientProvider client={createQueryClient()}>
        <QaTcTab
          ws="polaris"
          projectKey="ATLAS"
          projectId={crypto.randomUUID()}
          qaCaseId={crypto.randomUUID()}
          readOnly
        />
      </QueryClientProvider>,
    );
    await expect.element(screen.getByText('아직 TC가 없습니다')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'xlsx 업로드' }).query(),
    ).toBeNull();
  });
});
