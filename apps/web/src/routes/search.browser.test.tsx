import type { CollabDenyReason, SearchResult } from '@polaris/schema';
import { userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const collab = vi.hoisted(() => ({
  synced: false,
  denied: null as CollabDenyReason | null,
}));

interface FakeProviderOptions {
  onSynced: (data: { state: boolean }) => void;
  onAuthenticationFailed: (data: { reason: string }) => void;
}

/** 서버 없이 문서 연결을 흉내 낸다. 기본은 답하지 않고, synced면 첫 동기화 · denied면 거절을 보낸다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  class FakeProvider {
    readonly awareness = null;

    constructor(options: FakeProviderOptions) {
      const { synced, denied } = collab;
      if (synced) {
        queueMicrotask(() => options.onSynced({ state: true }));
      }
      if (denied) {
        queueMicrotask(() =>
          options.onAuthenticationFailed({ reason: denied }),
        );
      }
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const RECENT_KEY = 'polaris.recent-documents';

const START = '/w/polaris/p/ATLAS/qa/bugs';
const SHORTCUT = '{Control>}k{/Control}';
const DOC = '00000000-0000-4000-8000-000000000001';
const FR = '00000000-0000-4000-8000-000000000002';
const atlas = { key: 'ATLAS', name: 'Polaris Atlas' };
const mio = { key: 'MIO', name: 'mio app' };

function requirement(project: typeof atlas, itemKey: string, label: string) {
  return {
    type: 'item' as const,
    project,
    documentId: DOC,
    documentKind: 'prd' as const,
    itemKey,
    anchorKind: 'requirement' as const,
    label,
    code: 'FR-03',
  };
}

const FOUND: SearchResult = {
  current: [requirement(atlas, FR, '채팅 재연결')],
  others: [
    requirement(mio, crypto.randomUUID(), '소켓 재연결 A'),
    requirement(mio, crypto.randomUUID(), '소켓 재연결 B'),
    requirement(mio, crypto.randomUUID(), '소켓 재연결 C'),
  ],
};
const EMPTY: SearchResult = { current: [], others: [] };

const SERVER_ERROR = 500;
const DEV_DOC = '00000000-0000-4000-8000-000000000003';

let result: SearchResult;
let failing: boolean;
/** 검색 답은 이것이 끝난 뒤에 온다 */
let held: Promise<void>;
let calls: ApiCall[];

beforeEach(() => {
  collab.synced = false;
  collab.denied = null;
  result = FOUND;
  failing = false;
  held = Promise.resolve();
  const projects = readProjects(fakeProjects());
  calls = stubShellApi(OWNER_SHELL, (call) =>
    call.path.startsWith('/workspaces/polaris/search')
      ? held.then(searchReply)
      : projects(call),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function searchReply(): ApiReply {
  return failing
    ? { status: SERVER_ERROR, body: { code: 'internal' } }
    : { body: result };
}

type Screen = Awaited<ReturnType<typeof renderAt>>['screen'];

/** ⌘K는 상단 바가 떠야 듣는다. 그 전에 누른 키는 사라지므로 검색 버튼을 기다린 뒤 누른다 */
async function openByShortcut(screen: Screen) {
  await expect
    .element(screen.getByRole('button', { name: 'Atlas에서 검색 (⌘ K)' }))
    .toBeEnabled();
  await userEvent.keyboard(SHORTCUT);
  return screen.getByRole('dialog', { name: 'Atlas에서 검색' });
}

function searches() {
  return calls.filter((call) => call.path.includes('/search?'));
}

describe('⌘K 검색 (B02 ~ B04)', () => {
  it('⌘K로 열면 최근 연 문서와 명령이 보이고, Esc로 닫는다', async () => {
    localStorage.setItem(
      RECENT_KEY,
      JSON.stringify([
        { ws: 'polaris', projectKey: 'MIO', kind: 'policy' },
        { ws: 'polaris', projectKey: 'GONE', kind: 'prd' },
      ]),
    );
    const { screen } = await renderAt(START);
    const palette = await openByShortcut(screen);
    await expect.element(palette.getByRole('combobox')).toHaveFocus();
    const recent = palette.getByRole('group', { name: '최근 연 문서' });
    await expect
      .element(recent.getByRole('option', { name: /정책 정의표\s*MIO/ }))
      .toHaveAttribute('aria-selected', 'true');
    expect(recent.getByRole('option').all()).toHaveLength(1);
    await expect
      .element(palette.getByRole('option', { name: /프로젝트 이동/ }))
      .toBeVisible();
    expect(searches()).toEqual([]);

    await userEvent.keyboard('{Escape}');
    await expect.element(palette).not.toBeInTheDocument();
  });

  it('입력하면 지금 프로젝트 결과를 먼저 보이고, 고르면 그 문서의 그 항목 주소로 간다', async () => {
    const { screen, router } = await renderAt(START);
    await screen.getByRole('button', { name: 'Atlas에서 검색 (⌘ K)' }).click();
    const palette = screen.getByRole('dialog', { name: 'Atlas에서 검색' });
    await palette.getByRole('combobox').fill('재연결');

    const current = palette.getByRole('group', {
      name: 'ATLAS · 지금 프로젝트',
    });
    const hit = current.getByRole('option', {
      name: /PRD · FR-03 채팅 재연결/,
    });
    await expect.element(hit).toHaveAttribute('aria-selected', 'true');
    await expect
      .element(hit.getByText('재연결', { exact: true }))
      .toHaveProperty('tagName', 'STRONG');
    const others = palette.getByRole('group', { name: '다른 프로젝트' });
    expect(others.getByRole('option').all()).toHaveLength(2);
    await others.getByRole('button', { name: '결과 1개 더 보기' }).click();
    expect(others.getByRole('option').all()).toHaveLength(3);
    expect(searches().at(-1)?.path).toBe(
      '/workspaces/polaris/search?q=재연결&project=ATLAS',
    );

    await userEvent.keyboard('{ArrowDown}{ArrowUp}{Enter}');
    await expect.element(palette).not.toBeInTheDocument();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe('/w/polaris/p/ATLAS/planning/prd');
    expect(router.state.location.search).toEqual({ anchor: FR });
  });

  it('다른 프로젝트 결과를 눌러도 그 프로젝트 문서로 간다', async () => {
    const { screen, router } = await renderAt(START);
    const palette = await openByShortcut(screen);
    await palette.getByRole('combobox').fill('소켓');
    await palette.getByRole('option', { name: /소켓 재연결 A/ }).click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe('/w/polaris/p/MIO/planning/prd');
  });

  it('결과가 하나도 없으면 결과 없음 안내를 보인다', async () => {
    result = EMPTY;
    const { screen } = await renderAt(START);
    const palette = await openByShortcut(screen);
    await palette.getByRole('combobox').fill('결재선');
    await expect
      .element(palette.getByText('"결재선"와 일치하는 결과가 없습니다'))
      .toBeVisible();
    expect(palette.getByRole('option').all()).toHaveLength(0);
  });

  it('입력이 결과에 반영되기 전 Enter는 앞 결과를 열지 않는다', async () => {
    const { screen, router } = await renderAt(START);
    const palette = await openByShortcut(screen);
    const input = palette.getByRole('combobox');
    await input.fill('재연결');
    await expect
      .element(palette.getByRole('option', { name: /채팅 재연결/ }))
      .toBeVisible();

    let answer = () => {};
    held = new Promise((resolve) => {
      answer = resolve;
    });
    await input.fill('채팅');
    await userEvent.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe(START);
    await expect.element(palette).toBeInTheDocument();
    answer();

    await expect
      .poll(() => searches().at(-1)?.path)
      .toBe('/workspaces/polaris/search?q=채팅&project=ATLAS');
    await expect
      .element(palette.getByRole('option', { name: /채팅 재연결/ }))
      .toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    await expect.element(palette).not.toBeInTheDocument();
  });

  it('개발 문서 결과는 제목 · 파일명으로 보이고, 고르면 그 개발 문서로 간다', async () => {
    result = {
      current: [
        {
          type: 'dev_doc',
          project: atlas,
          devDocId: DEV_DOC,
          title: '결제 재시도 계획',
          fileName: '2026-12-22-결제-재시도-계획',
        },
      ],
      others: [],
    };
    const { screen, router } = await renderAt(START);
    const palette = await openByShortcut(screen);
    await palette.getByRole('combobox').fill('결제');
    const hit = palette.getByRole('option', { name: /결제 재시도 계획/ });
    await expect.element(hit).toBeVisible();
    expect(hit.element().textContent).toContain('2026-12-22-결제-재시도-계획');
    expect(hit.element().textContent).toContain('개발 문서');
    await userEvent.keyboard('{Enter}');
    await expect.element(palette).not.toBeInTheDocument();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`/w/polaris/p/ATLAS/docs/${DEV_DOC}`);
  });

  it('검색이 실패하면 앞 결과를 비우고 오류 안내를 보이며, Enter는 막히지 않는다(W08 결정 7)', async () => {
    const { screen, router } = await renderAt(START);
    const palette = await openByShortcut(screen);
    const input = palette.getByRole('combobox');
    await input.fill('재연결');
    await expect
      .element(palette.getByRole('option', { name: /채팅 재연결/ }))
      .toBeVisible();

    failing = true;
    await input.fill('프로젝트');
    await expect.element(palette.getByRole('alert')).toBeVisible();
    await expect
      .element(palette.getByRole('option', { name: /채팅 재연결/ }))
      .not.toBeInTheDocument();
    await expect
      .element(palette.getByRole('option', { name: /프로젝트 이동/ }))
      .toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    await expect.element(palette).not.toBeInTheDocument();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe('/w/polaris/projects');
  });

  it('기획 문서를 열면 최근 연 문서에 남는다', async () => {
    collab.synced = true;
    await renderAt('/w/polaris/p/ATLAS/planning/flow');
    await expect
      .poll(() => localStorage.getItem(RECENT_KEY))
      .toBe(
        JSON.stringify([{ ws: 'polaris', projectKey: 'ATLAS', kind: 'flow' }]),
      );
  });

  it('볼 수 없는 문서는 최근 연 문서에 남지 않는다', async () => {
    collab.denied = 'not_found';
    const { screen } = await renderAt('/w/polaris/p/ATLAS/planning/flow');
    await expect
      .element(
        screen.getByRole('heading', { name: '이 문서를 볼 수 없습니다' }),
      )
      .toBeVisible();
    expect(localStorage.getItem(RECENT_KEY)).toBeNull();
  });
});
