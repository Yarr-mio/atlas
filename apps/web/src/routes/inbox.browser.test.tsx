import { type InboxItem, InboxTargetType } from '@polaris/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '@/shared/api-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 문서 화면으로 옮겨 가도 서버 없이 연결 중으로 남게 한다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  class FakeProvider {
    readonly awareness = null;
    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const START = '/w/polaris/p/ATLAS/qa/bugs';
const INBOX = '/workspaces/polaris/inbox';
const RESOLVE_PATH = /^\/workspaces\/polaris\/inbox\/([^/]+)\/resolve$/;
const BELL = /^나에게 온 요청/;
const DOC = '00000000-0000-4000-8000-000000000001';
const DEV_DOC = '00000000-0000-4000-8000-000000000003';
const HANEUL = { id: '00000000-0000-4000-8000-000000000002', name: '하늘' };

function versionTarget() {
  const { target } = item('x');
  if (target.type !== InboxTargetType.Version) {
    throw new Error('버전 항목이 아닙니다');
  }
  return target;
}

function item(id: string, overrides: Partial<InboxItem> = {}): InboxItem {
  return {
    id,
    kind: 'version_approved',
    actor: HANEUL,
    target: {
      type: 'version',
      projectKey: 'ATLAS',
      documentId: DOC,
      documentKind: 'prd',
      label: '1.1.0',
    },
    createdAt: new Date().toISOString(),
    resolvedAt: null,
    ...overrides,
  };
}

/** 받은함 API를 메모리에서 흉내 낸다. 해결하면 해결됨 탭으로 옮긴다 */
function stubInbox(
  items: InboxItem[],
  reply: (call: ApiCall) => ApiReply | undefined = () => undefined,
) {
  const projects = readProjects(fakeProjects());
  return stubShellApi(OWNER_SHELL, (call: ApiCall) => {
    const open = items.filter(({ resolvedAt }) => resolvedAt === null);
    if (call.path === `${INBOX}/count`) {
      return { body: { open: open.length } };
    }
    if (call.path.startsWith(`${INBOX}?`)) {
      const resolved = call.path.includes('tab=resolved');
      return {
        body: {
          items: resolved
            ? items.filter(({ resolvedAt }) => resolvedAt !== null)
            : open,
          nextCursor: null,
        },
      };
    }
    const [, resolveId] = RESOLVE_PATH.exec(call.path) ?? [];
    if (call.method === HttpMethod.Post && resolveId) {
      const target = items.find(({ id }) => id === resolveId);
      if (target) {
        target.resolvedAt = new Date().toISOString();
      }
      return { status: HttpStatus.NoContent };
    }
    return reply(call) ?? projects(call);
  });
}

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('상단 바 종 · 받은함 팝오버 (C17)', () => {
  it('미해결이 없으면 배지가 없다', async () => {
    stubInbox([
      item(crypto.randomUUID(), { resolvedAt: '2026-12-20T00:00:00Z' }),
    ]);
    const { screen } = await renderAt(START);
    await expect
      .element(screen.getByRole('button', { name: '나에게 온 요청' }))
      .toBeVisible();
    await expect
      .element(screen.getByTestId('inbox-badge'))
      .not.toBeInTheDocument();
  });

  it('배지는 미해결 수이고, 탭을 바꾸면 해결된 항목이 보인다', async () => {
    stubInbox([
      item(crypto.randomUUID()),
      item(crypto.randomUUID(), { kind: 'version_approval_revoked' }),
      item(crypto.randomUUID(), {
        target: { ...versionTarget(), label: '0.9.0' },
        resolvedAt: '2026-12-20T00:00:00Z',
      }),
    ]);
    const { screen } = await renderAt(START);
    await expect
      .element(screen.getByTestId('inbox-badge'))
      .toHaveTextContent('2');

    await screen.getByRole('button', { name: BELL }).click();
    const popover = screen.getByRole('dialog', { name: '나에게 온 요청' });
    await expect
      .element(popover.getByRole('tab', { name: '미해결 2' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(popover.getByText('PRD v1.1.0 승인 취소'))
      .toBeVisible();
    await expect
      .element(popover.getByText('하늘 · 방금').first())
      .toBeVisible();

    await popover.getByRole('tab', { name: '해결됨' }).click();
    await expect.element(popover.getByText('PRD v0.9.0 승인')).toBeVisible();
    await expect
      .element(popover.getByText('PRD v1.1.0 승인 취소'))
      .not.toBeInTheDocument();
  });

  it.each([
    ['QA 담당', 'qa_case_assigned', '담당 지정', {}],
    ['완료 확인', 'qa_case_completion', '완료 확인 요청', { tab: 'progress' }],
    ['되돌리기', 'qa_case_returned', '완료 요청 되돌림', { tab: 'progress' }],
  ] as const)('%s 항목을 누르면 그 QA 건 상세로 간다', async (...row) => {
    const [, kind, action, search] = row;
    const id = crypto.randomUUID();
    stubInbox([
      item(id, {
        kind,
        target: {
          type: 'qa_case',
          projectKey: 'ATLAS',
          qaCaseId: '0193f6b0-0000-7000-8000-000000000010',
          seq: 3,
          qaCaseKey: 'QA-3',
          name: '로그인 흐름',
        },
      }),
    ]);
    const { screen, router } = await renderAt(START);
    await screen.getByRole('button', { name: BELL }).click();
    await screen
      .getByRole('button', { name: new RegExp(`QA-3 로그인 흐름 · ${action}`) })
      .click();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/w/polaris/p/ATLAS/qa/QA-3'),
    );
    expect(router.state.location.search).toEqual(search);
  });

  it('항목을 누르면 해결되고 그 문서의 버전 목록으로 간다', async () => {
    const id = crypto.randomUUID();
    const calls = stubInbox([item(id)]);
    const { screen, router } = await renderAt(START);
    await expect
      .element(screen.getByTestId('inbox-badge'))
      .toHaveTextContent('1');

    await screen.getByRole('button', { name: BELL }).click();
    await screen.getByRole('button', { name: /PRD v1\.1\.0 승인/ }).click();

    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(
        '/w/polaris/p/ATLAS/planning/prd',
      ),
    );
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: HttpMethod.Post,
        path: `${INBOX}/${id}/resolve`,
      }),
    );
    await expect
      .element(screen.getByTestId('inbox-badge'))
      .not.toBeInTheDocument();
  });

  it.each([
    ['기획 문서', 'prd', null, '/planning/prd'],
    ['개발 문서', 'dev_doc', DEV_DOC, `/docs/${DEV_DOC}`],
  ] as const)(
    '휴지통에 있는 %s의 멘션은 "삭제된 문서"로 보이고, 열면 볼 수 없음 안내 뒤 해결된다',
    async (_, documentKind, devDocId, path) => {
      const id = crypto.randomUUID();
      const calls = stubInbox(
        [
          item(id, {
            kind: 'mention',
            target: {
              type: 'comment',
              projectKey: 'ATLAS',
              documentId: DOC,
              documentKind,
              devDocId,
              threadId: crypto.randomUUID(),
              targetLabel: null,
              excerpt: '@민석 확인',
              deleted: true,
            },
          }),
        ],
        (call) =>
          call.path.endsWith('/planning-documents')
            ? { body: { items: [] } }
            : call.path.endsWith(`/dev-docs/${DEV_DOC}`)
              ? {
                  status: HttpStatus.NotFound,
                  body: { code: 'request.not_found' },
                }
              : undefined,
      );
      const { screen, router } = await renderAt(START);
      await screen.getByRole('button', { name: BELL }).click();
      await screen.getByRole('button', { name: /삭제된 문서 · 댓글/ }).click();

      await expect
        .element(
          screen.getByRole('heading', { name: '이 문서를 볼 수 없습니다' }),
        )
        .toBeVisible();
      expect(router.state.location.pathname).toBe(`/w/polaris/p/ATLAS${path}`);
      expect(calls).toContainEqual(
        expect.objectContaining({ path: `${INBOX}/${id}/resolve` }),
      );
    },
  );
});
