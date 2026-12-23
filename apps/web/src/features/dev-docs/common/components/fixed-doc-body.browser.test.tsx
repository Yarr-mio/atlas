import {
  type DevDocHead,
  type FixedDevDocKind,
  FIXED_DEV_DOC_KINDS,
  FIXED_DEV_DOC_NAME,
} from '@polaris/schema';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { StrictMode } from 'react';
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { FixedDocBody } from '@/features/dev-docs/common';
import { fakeRepository, replyDevDocs } from '@/shared/testing/fake-dev-docs';
import { renderWithQuery } from '@/shared/testing/render-with-query';
import { stubApi } from '@/shared/testing/stub-api';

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

const API_SPEC: FixedDevDocKind = 'api_spec';
const OTHERS = FIXED_DEV_DOC_KINDS.filter((kind) => kind !== API_SPEC);
/** 편집기가 자리를 차지했는지 알려 주는 글. 아직 없는 편집기는 준비 중 안내를 보인다 */
const PLACEHOLDER = '이 편집기는 준비 중입니다';
const SHOWN: Partial<Record<FixedDevDocKind, string>> = {
  architecture: '서비스 추가',
  environment: '환경 추가',
  erd: '아직 테이블이 없습니다',
};

/** 글 편집기의 위키링크가 이동을 쓰므로 라우터 안에서 그린다 */
function renderBody(kind: FixedDevDocKind) {
  const documentId = crypto.randomUUID();
  const body = (
    <FixedDocBody
      ws="polaris"
      projectKey="ATLAS"
      head={head(kind, documentId)}
      kind={kind}
      documentId={documentId}
      collabUrl={inject('collabUrl')}
    />
  );
  const router = createRouter({
    routeTree: createRootRoute({ component: () => body }),
    history: createMemoryHistory(),
  });
  return renderWithQuery(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('고정 문서 본문(W11-2)', () => {
  it('api_spec: API 명세 편집기를 열어 엔드포인트를 만들고 프로젝트 레포를 고른다', async () => {
    const store = {
      repositories: [fakeRepository('BE', 'org/atlas-api')],
      common: [],
      branches: [],
    };
    stubApi((call) => replyDevDocs(store, call) ?? { status: 404, body: {} });
    const screen = await renderBody(API_SPEC);
    await screen.getByRole('button', { name: '새 엔드포인트' }).click();
    await userEvent.keyboard('/saves{Enter}');
    await expect
      .element(screen.getByRole('article', { name: 'GET /saves' }))
      .toBeVisible();
    await screen.getByRole('button', { name: /^레포/ }).click();
    await screen.getByRole('menuitemradio', { name: 'BE' }).click();
    await expect
      .element(screen.getByRole('button', { name: '레포: BE' }))
      .toBeVisible();
  });

  it.each(OTHERS)(
    '%s: 구조화 본문을 협업 연결로 열고 종류별 편집기 자리를 그린다',
    async (kind) => {
      const screen = await renderBody(kind);
      await expect
        .element(screen.getByText(SHOWN[kind] ?? PLACEHOLDER))
        .toBeVisible();
      await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
    },
  );
});
