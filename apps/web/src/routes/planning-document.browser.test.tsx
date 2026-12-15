import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { routeTree } from '@/routes/route-tree';
import { createQueryClient } from '@/shared/query/query-client';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';

const collab = vi.hoisted(() => ({ unsynced: 0 }));

interface FakeProviderOptions {
  document: Y.Doc;
  onUnsyncedChanges: (data: { number: number }) => void;
}

/**
 * 서버 없이 문서 연결을 흉내 낸다. 저장 안 된 변경 수를 정해 보낼 수 있다.
 * 받은 문서에는 PRD · IA · 흐름 첫 내용을 넣어 둔다(종류마다 자기 부분만 읽는다)
 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const model = await import('@polaris/doc-model');
  class FakeProvider {
    readonly awareness = null;

    constructor(options: FakeProviderOptions) {
      const { document } = options;
      model.ensureSchemaVersion(document);
      model.seedPrd(document, {
        product: '알림톡',
        author: '민석',
        writtenOn: '2026-12-15',
      });
      model.seedIa(document, '알림톡');
      model.seedFlow(document);
      const { unsynced } = collab;
      if (unsynced > 0) {
        queueMicrotask(() => options.onUnsyncedChanges({ number: unsynced }));
      }
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const SHELL: FakeShell = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};

const KIND_LABELS = ['PRD', 'IA', '정책 정의표', '사용자 흐름', '화면 설계'];
const PENDING_NOTICE = '이 문서의 편집 화면은 아직 준비 중입니다.';
/** 편집기가 붙은 종류(W04-03 PRD · W04-04 정책 정의표 · W05-01 IA · W05-02 사용자 흐름). 나머지는 준비 중 안내 */
const KINDS_WITH_EDITOR: ReadonlySet<string> = new Set([
  'PRD',
  'IA',
  '정책 정의표',
  '사용자 흐름',
]);

/** 종류마다 그 편집기에만 있는 것 */
const EDITOR_MARK: Readonly<Record<string, (screen: Locator) => Locator>> = {
  PRD: (screen) => screen.getByText('제품 요구사항 명세서'),
  IA: (screen) => screen.getByRole('group', { name: '알림톡 항목' }),
  '정책 정의표': (screen) =>
    screen.getByRole('heading', { name: '아직 정책 표가 없습니다' }),
  '사용자 흐름': (screen) => screen.getByRole('group', { name: '시작 단계' }),
};

function routerAt(path: string) {
  return createRouter({
    routeTree,
    context: { queryClient: createQueryClient() },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

async function renderAt(path: string) {
  return render(<RouterProvider router={routerAt(path)} />);
}

beforeEach(() => {
  collab.unsynced = 0;
  stubShellApi(SHELL, readProjects(fakeProjects()));
});

describe('기획 문서 공통 틀 (C01 머리 · AC-PE-01)', () => {
  it('사이드바의 다섯 문서가 각각 열리고 머리에 종류 이름이 보인다. 만들기 · 지우기 버튼은 없다', async () => {
    const screen = await renderAt('/w/polaris/p/ATLAS/planning/prd');
    const nav = screen.getByRole('navigation', { name: '영역 목록' });
    await expect.element(nav.getByRole('link', { name: 'PRD' })).toBeVisible();
    expect(nav.getByRole('link').all()).toHaveLength(KIND_LABELS.length);
    expect(nav.getByRole('button').all()).toHaveLength(0);

    for (const label of KIND_LABELS) {
      await nav.getByRole('link', { name: label }).click();
      await expect
        .element(screen.getByRole('heading', { level: 1, name: label }))
        .toBeVisible();
      if (KINDS_WITH_EDITOR.has(label)) {
        expect(screen.getByText(PENDING_NOTICE).query()).toBeNull();
      } else {
        await expect.element(screen.getByText(PENDING_NOTICE)).toBeVisible();
      }
    }
  });

  it('종류를 바꾸면 그 종류의 편집기를 따로 받아 띄운다(PRD · IA · 정책 · 흐름, W04 브리핑 결정 10)', async () => {
    const screen = await renderAt('/w/polaris/p/ATLAS/planning/flow');
    const nav = screen.getByRole('navigation', { name: '영역 목록' });
    const labels = [...KINDS_WITH_EDITOR];
    for (const label of [...labels, labels[0]!]) {
      await nav.getByRole('link', { name: label }).click();
      await expect.element(EDITOR_MARK[label]!(screen.locator)).toBeVisible();
      for (const other of labels.filter((item) => item !== label)) {
        expect(EDITOR_MARK[other]!(screen.locator).query()).toBeNull();
      }
    }
  });

  it('저장 안 된 변경이 있으면 탭 닫기 · 새로고침에 브라우저 이탈 확인을 띄운다 (LB-6b)', async () => {
    collab.unsynced = 1;
    const screen = await renderAt('/w/polaris/p/ATLAS/planning/policy');
    await expect
      .element(screen.getByRole('heading', { level: 1, name: '정책 정의표' }))
      .toBeVisible();

    await expect
      .poll(() => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      })
      .toBe(true);
  });

  it('저장 안 된 변경이 없으면 이탈 확인이 없다', async () => {
    const screen = await renderAt('/w/polaris/p/ATLAS/planning/policy');
    await expect
      .element(screen.getByRole('heading', { level: 1, name: '정책 정의표' }))
      .toBeVisible();
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('화면 설계 보기 탭 (C-3 · 0절 주소)', () => {
  const SCREENS = '/w/polaris/p/ATLAS/planning/screens';

  it('스토리보드가 먼저 열리고, `디자인 캔버스` 탭을 누르면 주소가 ?view=canvas가 되며 캔버스가 열린다', async () => {
    const router = routerAt(SCREENS);
    const screen = await render(<RouterProvider router={router} />);
    const tabs = screen.getByRole('tablist', { name: '화면 설계 보기' });
    const storyboard = tabs.getByRole('tab', { name: '스토리보드' });
    const canvas = tabs.getByRole('tab', { name: '디자인 캔버스' });
    await expect.element(storyboard).toHaveAttribute('aria-selected', 'true');
    await expect.element(screen.getByText(PENDING_NOTICE)).toBeVisible();

    await canvas.click();
    await expect.element(canvas).toHaveAttribute('aria-selected', 'true');
    expect(router.state.location.search).toEqual({ view: 'canvas' });
    await expect.element(screen.getByText('화면 0 · 레이어 0')).toBeVisible();
    expect(screen.getByText(PENDING_NOTICE).query()).toBeNull();

    await storyboard.click();
    await expect.element(screen.getByText(PENDING_NOTICE)).toBeVisible();
    expect(router.state.location.search).toEqual({});
  });

  it('?view=canvas로 바로 열면 디자인 캔버스가 열리고, 다른 문서에는 탭이 없다', async () => {
    const screen = await renderAt(`${SCREENS}?view=canvas`);
    await expect
      .element(screen.getByRole('tab', { name: '디자인 캔버스' }))
      .toHaveAttribute('aria-selected', 'true');
    await expect.element(screen.getByText('화면 0 · 레이어 0')).toBeVisible();

    await screen
      .getByRole('navigation', { name: '영역 목록' })
      .getByRole('link', { name: 'IA' })
      .click();
    await expect
      .element(screen.getByRole('heading', { level: 1, name: 'IA' }))
      .toBeVisible();
    expect(screen.getByRole('tablist').query()).toBeNull();
  });
});
