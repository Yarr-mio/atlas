import { EditorView } from '@codemirror/view';
import { DevDocCategory, type DevDocHead } from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DevDocBody } from '@/features/dev-docs/components/DevDocBody';
import { DevDocVariantToggle } from '@/features/dev-docs/components/DevDocVariantToggle';
import { DevDocVersion } from '@/features/dev-docs/components/DevDocVersion';
import { useBodyVariant } from '@/features/dev-docs/hooks/use-body-variant';
import { createQueryClient } from '@/shared/query/query-client';

const HUMAN_ID = '0193a000-0000-7000-8000-000000000101';

function head(agent: string | null): DevDocHead {
  return {
    id: '0193a000-0000-7000-8000-000000000100',
    kind: 'markdown',
    title: '편집기 계획',
    fileName: '2026-12-22-편집기-계획',
    path: 'feat-editor/plan/2026-12-22-편집기-계획',
    category: DevDocCategory.enum.plan,
    date: '2026-12-22',
    branch: {
      id: '0193a000-0000-7000-8000-000000000102',
      name: 'feat/editor',
      slug: 'feat-editor',
      status: 'active',
    },
    repository: null,
    documents: { human: HUMAN_ID, agent, structured: null },
    createdAt: '2026-12-22T00:00:00.000Z',
    linksPending: false,
  };
}

/** 문서 화면처럼 머리의 버전 탭(D1)과 본문을 함께 그린다 */
function BodyWithTabs({ docHead }: { docHead: DevDocHead }) {
  const body = useBodyVariant(docHead, {});
  return (
    <>
      {!body.single && (
        <DevDocVariantToggle value={body.variant} onChange={body.pick} />
      )}
      <DevDocBody ws="polaris" projectKey="ATLAS" head={docHead} body={body} />
    </>
  );
}

/** 본문은 위키링크(트리 · 이동)를 쓰므로 라우터 · 쿼리 안에서 그린다 */
function renderBody(docHead: DevDocHead) {
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <BodyWithTabs docHead={docHead} />,
    }),
    history: createMemoryHistory(),
  });
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

function shown(editor: Locator): string {
  const view = EditorView.findFromDOM(editor.element() as HTMLElement);
  return view?.state.doc.toString() ?? '';
}

describe('개발 문서 본문(D-9)', () => {
  it('기본은 사람용이고, AI용이 없으면 AI용 탭에 안내만 보인다', async () => {
    const screen = await renderBody(head(null));
    const human = screen.getByRole('tab', { name: '사람용' });
    await expect.element(human).toHaveAttribute('aria-selected', 'true');
    await expect
      .element(screen.getByLabelText('불러오는 중'))
      .toBeInTheDocument();

    await screen.getByRole('tab', { name: 'AI용' }).click();
    await expect
      .element(screen.getByText('AI용 문서가 아직 없습니다.', { exact: false }))
      .toBeVisible();
  });

  it('공통 자유 문서는 본문 하나: 사람용 · AI용 토글 없이 연다(공통 문서 5절)', async () => {
    const screen = await renderBody({
      ...head(null),
      path: '공통/2026-12-22-편집기-계획',
      category: null,
      branch: null,
    });
    await expect
      .element(screen.getByLabelText('불러오는 중'))
      .toBeInTheDocument();
    await expect
      .element(screen.getByRole('tab', { name: '사람용' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('tab', { name: 'AI용' }))
      .not.toBeInTheDocument();
  });

  it('공통 자유 문서: 실제 협업 연결로 열고 고치며, 템플릿 누락 경고가 없다', async () => {
    const screen = await render(
      <StrictMode>
        <DevDocVersion
          documentId={crypto.randomUUID()}
          variant="human"
          category={null}
          collabUrl={inject('collabUrl')}
        />
      </StrictMode>,
    );
    const editor = screen.getByRole('textbox', { name: '사람용 본문' });
    await editor.click();
    await userEvent.keyboard('## 결정{Enter}');
    await expect.poll(() => shown(editor)).toBe('## 결정\n');
    await expect.element(screen.getByRole('status')).not.toBeInTheDocument();
  });

  it('사람용: 실제 협업 연결로 열고 고치며, 필수 섹션 누락을 알린다(D-4)', async () => {
    const screen = await render(
      <StrictMode>
        <DevDocVersion
          documentId={crypto.randomUUID()}
          variant="human"
          category={DevDocCategory.enum.plan}
          collabUrl={inject('collabUrl')}
        />
      </StrictMode>,
    );
    const editor = screen.getByRole('textbox', { name: '사람용 본문' });
    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent(
        '⚠ 필수 섹션 누락: 이상적인 결과, 현재 상태, 문제, 원인',
      );

    await editor.click();
    await userEvent.keyboard('## 원인{Enter}');
    await expect.poll(() => shown(editor)).toBe('## 원인\n');
    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent('⚠ 필수 섹션 누락: 이상적인 결과, 현재 상태, 문제');
  });

  it('AI용: 읽기 화면으로 열리고 [편집]을 눌러야 고칠 수 있다', async () => {
    const screen = await render(
      <StrictMode>
        <DevDocVersion
          documentId={crypto.randomUUID()}
          variant="agent"
          category={DevDocCategory.enum.plan}
          collabUrl={inject('collabUrl')}
        />
      </StrictMode>,
    );
    const editor = screen.getByRole('textbox', { name: 'AI용 본문' });
    await expect.element(editor).toHaveAttribute('contenteditable', 'false');
    await expect.element(screen.getByRole('status')).not.toBeInTheDocument();

    await screen.getByRole('button', { name: '편집' }).click();
    await expect.element(editor).toHaveAttribute('contenteditable', 'true');
    await editor.click();
    await userEvent.keyboard('에이전트 기록');
    await expect.poll(() => shown(editor)).toBe('에이전트 기록');
    await expect
      .element(screen.getByRole('button', { name: '편집' }))
      .not.toBeInTheDocument();
  });
});
