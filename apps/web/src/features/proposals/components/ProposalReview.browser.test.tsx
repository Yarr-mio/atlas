import {
  type DocumentProposalItem,
  type DocumentProposalList,
  ErrorCode,
  type RevertiblePlanningChangeList,
} from '@polaris/schema';
import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { ProposalBanner } from '@/features/proposals';
import {
  CHANGE_ID,
  DOC_ID,
  PROP_CONFLICT_ID,
  PROP_OPEN_ID,
  seedChanges,
  seedProposals,
} from '@/features/proposals/testing/proposal-seed';
import { createQueryClient } from '@/shared/query/query-client';
import { stubApi } from '@/shared/testing/stub-api';

const BASE = `/workspaces/polaris/projects/ATLAS/documents/${DOC_ID}/proposals`;

const CONFLICT_DETAIL =
  '제안 이후 대상 항목이 변경되었습니다. 문서를 다시 확인하세요.';

const ALREADY_RESOLVED = '이미 처리된 제안입니다.';

let proposalsState: DocumentProposalList;
let changesState: RevertiblePlanningChangeList;
/** 수락하면 409를 돌려주고 서버에서 충돌로 바뀌는 제안 */
let conflictOnAccept: ReadonlySet<string>;

beforeEach(() => {
  conflictOnAccept = new Set();
  proposalsState = seedProposals();
  changesState = seedChanges();
});

async function renderBanner() {
  const client = createQueryClient();
  const root = createRootRoute();
  const route = createRoute({
    getParentRoute: () => root,
    path: '/$ws/$projectKey',
    component: () => (
      <QueryClientProvider client={client}>
        <ProposalBanner documentId={DOC_ID} />
      </QueryClientProvider>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ['/polaris/ATLAS'] }),
  });
  return render(<RouterProvider router={router} />);
}

const HttpMethod = { Get: 'GET', Post: 'POST' } as const;

function patchProposal(id: string, patch: Partial<DocumentProposalItem>) {
  proposalsState = {
    ...proposalsState,
    items: proposalsState.items.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    ),
  };
}

const START_REASON = "시작 화면이 이미 '홈' 프레임으로 정해졌습니다";

function markConflicted(id: string) {
  patchProposal(id, {
    status: 'conflicted',
    conflicted: true,
    conflictAnchors: ['screens:start'],
    conflictReasons: [START_REASON],
  });
}

/** 다른 사람이 먼저 처리한 제안. 서버는 409를 주고 다음 목록에서 뺀다 */
function replyAlreadyResolved(id: string) {
  patchProposal(id, { status: 'accepted' });
  return {
    status: 409,
    body: { code: ErrorCode.ProposalNotOpen, detail: ALREADY_RESOLVED },
  };
}

function replyPost(path: string) {
  const conflicting = [...conflictOnAccept].find(
    (id) => path === `${BASE}/${id}/accept`,
  );
  if (conflicting) {
    markConflicted(conflicting);
    return {
      status: 409,
      body: { code: ErrorCode.ProposalConflict, detail: CONFLICT_DETAIL },
    };
  }
  if (path === `${BASE}/${PROP_OPEN_ID}/accept`) {
    proposalsState = {
      ...proposalsState,
      items: proposalsState.items.map((item) =>
        item.id === PROP_OPEN_ID ? { ...item, status: 'accepted' } : item,
      ),
      openCount: 1,
    };
    return {
      body: {
        proposalId: PROP_OPEN_ID,
        status: 'accepted',
        changeId: CHANGE_ID,
      },
    };
  }
  if (path === `${BASE}/${PROP_CONFLICT_ID}/reject`) {
    proposalsState = {
      ...proposalsState,
      items: proposalsState.items.map((item) =>
        item.id === PROP_CONFLICT_ID
          ? { ...item, status: 'rejected', conflicted: false }
          : item,
      ),
      openCount: 0,
    };
    return { body: { proposalId: PROP_CONFLICT_ID, status: 'rejected' } };
  }
  if (path === `${BASE}/changes/${CHANGE_ID}/revert`) {
    changesState = {
      items: changesState.items.map((c) =>
        c.changeId === CHANGE_ID
          ? { ...c, revertedAt: '2026-12-24T00:05:00.000Z' }
          : c,
      ),
    };
    return {
      body: {
        changeId: CHANGE_ID,
        documentId: DOC_ID,
        revertedAt: '2026-12-24T00:05:00.000Z',
        newChangeId: null,
        rev: 'rev-2',
      },
    };
  }
  return { status: 404 };
}

function replyProposalsStub(call: { method: string; path: string }) {
  if (call.method === HttpMethod.Get && call.path === BASE) {
    return { body: proposalsState };
  }
  if (
    call.method === HttpMethod.Get &&
    call.path === `${BASE}/revertible-changes`
  ) {
    return { body: changesState };
  }
  return call.method === HttpMethod.Post
    ? replyPost(call.path)
    : { status: 404 };
}

describe('에이전트 제안 검토 UI (C14 · C14-1 · C20)', () => {
  it('배너 · 제안 수락 · 충돌 제안(수락 비활성/거절 가능) · 변경 되돌리기가 동작한다', async () => {
    stubApi(replyProposalsStub);

    const screen = await renderBanner();
    await expect
      .element(screen.getByText('에이전트 제안 2건 검토 대기'))
      .toBeVisible();
    await expect.element(screen.getByText('충돌 1건')).toBeVisible();

    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    await expect
      .element(dialog.getByText('결제 요구사항 추가').first())
      .toBeVisible();
    await dialog.getByRole('button', { name: '제안 수락' }).click();

    await expect
      .element(dialog.getByText("'FR-01 결제' 항목이 바뀌었습니다"))
      .toBeVisible();
    await expect.element(dialog.getByText('· FR-01 결제')).toBeVisible();
    await expect.element(dialog.getByText('기존 요구사항')).toBeVisible();
    await expect.element(dialog.getByText('변경된 요구사항')).toBeVisible();
    await expect
      .element(dialog.getByRole('button', { name: '제안 수락' }))
      .toBeDisabled();
    await dialog.getByRole('button', { name: '제안 거절' }).click();
    await expect
      .element(dialog.getByText('검토 대기 중인 제안이 없습니다.'))
      .toBeVisible();

    await dialog.getByRole('button', { name: /바로 반영된 변경/ }).click();
    await dialog.getByRole('button', { name: '되돌리기' }).click();
    await expect.element(dialog.getByText('되돌림')).toBeVisible();
  });

  it('수락이 충돌로 실패하면 그 제안만 충돌로 바뀌고 다른 제안에는 오류가 남지 않는다', async () => {
    patchProposal(PROP_CONFLICT_ID, {
      status: 'open',
      conflicted: false,
      conflictAnchors: [],
      conflictReasons: [],
      intent: '문구 수정 제안',
    });
    conflictOnAccept = new Set([PROP_OPEN_ID]);
    stubApi(replyProposalsStub);

    const screen = await renderBanner();
    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    const accept = dialog.getByRole('button', { name: '제안 수락' });
    await accept.click();

    await expect
      .element(dialog.getByText('제안한 뒤 문서가 바뀌어 수락할 수 없습니다.'))
      .toBeVisible();
    await expect.element(dialog.getByText(START_REASON)).toBeVisible();
    await expect
      .element(dialog.getByText(/지금 문서를 확인하고 제안을 거절하세요/))
      .toBeVisible();
    await expect
      .element(dialog.getByText(/screens:start/))
      .not.toBeInTheDocument();
    await expect.element(accept).toBeDisabled();
    await expect.element(screen.getByText('충돌 1건')).toBeVisible();
    expect(dialog.getByRole('alert').elements()).toHaveLength(1);

    await dialog.getByRole('button', { name: /문구 수정 제안/ }).click();
    await expect.element(accept).toBeEnabled();
    await expect.element(dialog.getByRole('alert')).not.toBeInTheDocument();
  });

  it('충돌이 아닌 실패 문구도 실패한 제안에만 보인다', async () => {
    patchProposal(PROP_CONFLICT_ID, {
      status: 'open',
      conflicted: false,
      conflictAnchors: [],
      conflictReasons: [],
      intent: '문구 수정 제안',
    });
    stubApi((call) =>
      call.path === `${BASE}/${PROP_OPEN_ID}/reject`
        ? { status: 500, body: { detail: '잠시 뒤 다시 시도하세요.' } }
        : replyProposalsStub(call),
    );

    const screen = await renderBanner();
    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    await dialog.getByRole('button', { name: '제안 거절' }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();

    await dialog.getByRole('button', { name: /문구 수정 제안/ }).click();
    await expect.element(dialog.getByRole('alert')).not.toBeInTheDocument();
    await dialog.getByRole('button', { name: /결제 요구사항 추가/ }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();
  });

  it('다른 사람이 먼저 처리한 제안은 목록에서 빠져도 실패를 알린다', async () => {
    patchProposal(PROP_CONFLICT_ID, {
      status: 'open',
      conflicted: false,
      conflictAnchors: [],
      conflictReasons: [],
      intent: '문구 수정 제안',
    });
    stubApi((call) => {
      const id = [PROP_OPEN_ID, PROP_CONFLICT_ID].find((proposalId) =>
        call.path.startsWith(`${BASE}/${proposalId}/`),
      );
      return id ? replyAlreadyResolved(id) : replyProposalsStub(call);
    });

    const screen = await renderBanner();
    await screen.getByRole('button', { name: '제안 검토' }).click();
    const dialog = screen.getByRole('dialog');
    await dialog.getByRole('button', { name: '제안 수락' }).click();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(`'결제 요구사항 추가' 제안: ${ALREADY_RESOLVED}`);
    await expect
      .element(dialog.getByRole('button', { name: /결제 요구사항 추가/ }))
      .not.toBeInTheDocument();

    await dialog.getByRole('button', { name: '제안 거절' }).click();
    await expect
      .element(dialog.getByText('검토 대기 중인 제안이 없습니다.'))
      .toBeVisible();
    await expect
      .element(dialog.getByRole('alert'))
      .toHaveTextContent(`'문구 수정 제안' 제안: ${ALREADY_RESOLVED}`);
  });

  it('검토 창을 열면 그사이 생긴 충돌을 다시 불러온다', async () => {
    stubApi(replyProposalsStub);
    const screen = await renderBanner();
    await expect.element(screen.getByText('충돌 1건')).toBeVisible();

    markConflicted(PROP_OPEN_ID);
    await screen.getByRole('button', { name: '제안 검토' }).click();
    await expect
      .element(screen.getByRole('dialog').getByText(START_REASON))
      .toBeVisible();
    await expect.element(screen.getByText('충돌 2건')).toBeVisible();
  });
});
