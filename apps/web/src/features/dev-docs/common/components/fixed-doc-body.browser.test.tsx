import {
  type DevDocHead,
  type FixedDevDocKind,
  FIXED_DEV_DOC_KINDS,
  FIXED_DEV_DOC_NAME,
} from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { type ReactNode, StrictMode } from 'react';
import { describe, expect, inject, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { FixedDocBody } from '@/features/dev-docs/common';
import { createQueryClient } from '@/shared/query/query-client';

function head(kind: FixedDevDocKind, documentId: string): DevDocHead {
  const name = FIXED_DEV_DOC_NAME[kind];
  return {
    id: crypto.randomUUID(),
    kind,
    title: name,
    fileName: name,
    path: `공통/${name}`,
    category: null,
    date: null,
    branch: null,
    repository: null,
    documents: { human: null, agent: null, structured: documentId },
    createdAt: '2026-12-22T00:00:00.000Z',
    linksPending: false,
  };
}

/** 편집기가 자리를 차지했는지 알려 주는 글. 아직 없는 편집기는 준비 중 안내를 보인다 */
const PLACEHOLDER = '이 편집기는 준비 중입니다';
const SHOWN: Partial<Record<FixedDevDocKind, string>> = {
  environment: '환경 추가',
};

/** 글 편집기의 위키링크가 트리 · 이동을 쓰므로 라우터 · 쿼리 안에서 그린다 */
function renderInApp(body: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => body }),
    history: createMemoryHistory(),
  });
  return render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}

describe('고정 문서 본문(W11-2)', () => {
  it.each(FIXED_DEV_DOC_KINDS)(
    '%s: 구조화 본문을 협업 연결로 열고 종류별 편집기 자리를 그린다',
    async (kind) => {
      const documentId = crypto.randomUUID();
      const screen = await renderInApp(
        <FixedDocBody
          ws="polaris"
          projectKey="ATLAS"
          head={head(kind, documentId)}
          kind={kind}
          documentId={documentId}
          collabUrl={inject('collabUrl')}
        />,
      );
      await expect
        .element(screen.getByText(SHOWN[kind] ?? PLACEHOLDER))
        .toBeVisible();
      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
    },
  );
});
