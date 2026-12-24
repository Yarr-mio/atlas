import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QaBugReportDialog } from '@/features/qa/components/QaBugReportDialog';
import { emptyBugForm } from '@/features/qa/lib/bug-form';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';

const WS = 'polaris';
const KEY = 'ATLAS';
const PROJECT_ID = '0193a000-0000-7000-8000-0000000000p1';
const SEGMENT_WIDTH = 248;
const SHELL = {
  me: { name: '하늘', email: 'haneul@example.com' },
  workspaces: [{ slug: WS, name: 'Polaris 팀', role: 'owner' as const }],
};

function stubDialog(onSave?: (call: ApiCall) => ApiReply) {
  const projects = readProjects(fakeProjects());
  stubShellApi(SHELL, (call: ApiCall): ApiReply => {
    if (
      call.path.startsWith(`/workspaces/${WS}/projects/${KEY}/link-targets`)
    ) {
      return {
        body: {
          items: [
            {
              documentId: '0193f6b0-0000-7000-8000-0000000000d1',
              itemKey: '0193f6b0-0000-7000-8000-0000000000d2',
              documentKind: 'ia',
              kind: 'ia_node',
              label: '홈',
              code: null,
              deleted: false,
            },
          ],
        },
      };
    }
    if (
      call.method === HttpMethod.Post &&
      call.path === `/workspaces/${WS}/projects/${KEY}/qa-bugs`
    ) {
      return onSave?.(call) ?? { status: 201, body: call.body };
    }
    return projects(call);
  });
}

async function renderDialog() {
  stubDialog();
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <QaBugReportDialog
        ws={WS}
        projectKey={KEY}
        projectId={PROJECT_ID}
        open
        initial={emptyBugForm('bug')}
        onClose={() => undefined}
      />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('버그 리포트 작성 모달', () => {
  it('종류를 바꿔도 입력한 값을 유지하고 본문 칸만 바꾼다', async () => {
    const screen = await renderDialog();
    await expect
      .element(screen.getByRole('dialog', { name: '버그 리포트' }))
      .toBeVisible();
    await screen.getByLabelText('제목').fill('동의 풀림');
    await screen.getByLabelText('기기 정보').fill('iPhone');
    await screen.getByRole('radio', { name: '개선 제안' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '개선 제안' }))
      .toBeVisible();
    await expect
      .element(screen.getByLabelText('제목'))
      .toHaveValue('동의 풀림');
    await expect.element(screen.getByLabelText('기존 UI · 기능')).toBeVisible();
    await screen.getByLabelText('기존 UI · 기능').fill('저장 목록');
    await screen.getByRole('radio', { name: '버그' }).click();
    await expect
      .element(screen.getByLabelText('기기 정보'))
      .toHaveValue('iPhone');
    await screen.getByRole('radio', { name: '개선 제안' }).click();
    await expect
      .element(screen.getByLabelText('기존 UI · 기능'))
      .toHaveValue('저장 목록');
  });

  it('종류와 재현 빈도 고르기는 248px이고 누르면 바로 선택된다', async () => {
    const screen = await renderDialog();
    const kind = screen.getByRole('radiogroup', { name: '종류' }).element();
    const repro = screen
      .getByRole('radiogroup', { name: '재현 빈도' })
      .element();
    expect(kind.getBoundingClientRect().width).toBe(SEGMENT_WIDTH);
    expect(repro.getBoundingClientRect().width).toBe(SEGMENT_WIDTH);
    await screen.getByRole('radio', { name: '항상 발생' }).click();
    await expect
      .element(screen.getByRole('radio', { name: '항상 발생' }))
      .toHaveAttribute('aria-checked', 'true');
    expect(
      getComputedStyle(
        screen.getByRole('radio', { name: '항상 발생' }).element(),
      ).backgroundColor,
    ).toBe('rgb(255, 255, 255)');
  });

  it('임시 저장은 제목만, 올리기는 기능 영역과 심각도도 필요하다', async () => {
    const screen = await renderDialog();
    await screen.getByRole('button', { name: '임시 저장' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('제목을 입력해 주세요.');
    await screen.getByLabelText('제목').fill('제목만');
    await screen.getByRole('button', { name: '올리기' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('제목, 기능 영역, 심각도를 입력해 주세요.');
  });

  it('저장에 실패하면 모달과 입력값을 유지한다', async () => {
    stubDialog(() => ({
      status: 500,
      body: { detail: '저장 실패' },
    }));
    const screen = await render(
      <QueryClientProvider client={createQueryClient()}>
        <QaBugReportDialog
          ws={WS}
          projectKey={KEY}
          projectId={PROJECT_ID}
          open
          initial={emptyBugForm('bug')}
          onClose={() => undefined}
        />
      </QueryClientProvider>,
    );
    await screen.getByLabelText('제목').fill('실패해도 유지');
    await screen.getByRole('button', { name: '임시 저장' }).click();
    await expect.element(screen.getByRole('alert')).toBeVisible();
    await expect
      .element(screen.getByRole('dialog', { name: '버그 리포트' }))
      .toBeVisible();
    await expect
      .element(screen.getByLabelText('제목'))
      .toHaveValue('실패해도 유지');
  });

  it('한글 조합 중 Enter로 제출되지 않는다', async () => {
    const saves: ApiCall[] = [];
    stubDialog((call) => {
      saves.push(call);
      return { status: 201, body: call.body };
    });
    const screen = await render(
      <QueryClientProvider client={createQueryClient()}>
        <QaBugReportDialog
          ws={WS}
          projectKey={KEY}
          projectId={PROJECT_ID}
          open
          initial={{
            ...emptyBugForm('bug'),
            title: '제목',
            featureArea: '홈',
            severity: 'major',
          }}
          onClose={() => undefined}
        />
      </QueryClientProvider>,
    );
    const title = screen.getByLabelText('제목');
    await title.click();
    title
      .element()
      .dispatchEvent(
        new CompositionEvent('compositionstart', { bubbles: true }),
      );
    await userEvent.keyboard('{Enter}');
    expect(saves).toHaveLength(0);
  });
});
