import type { SearchResult } from '@polaris/schema';
import { userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall } from '@/shared/testing/stub-api';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 문서 화면이 서버 없이 열리게 문서 연결을 비워 둔다 */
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

let result: SearchResult;
let calls: ApiCall[];

beforeEach(() => {
  result = FOUND;
  const projects = readProjects(fakeProjects());
  calls = stubShellApi(OWNER_SHELL, (call) =>
    call.path.startsWith('/workspaces/polaris/search')
      ? { body: result }
      : projects(call),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function searches() {
  return calls.filter((call) => call.path.includes('/search?'));
}

describe('⌘K 검색 (B02 ~ B04)', () => {
  it('⌘K로 열면 최근 연 문서와 명령이 보이고, Esc로 닫는다', async () => {
    localStorage.setItem(
      'polaris.recent-documents',
      JSON.stringify([{ ws: 'polaris', projectKey: 'MIO', kind: 'policy' }]),
    );
    const { screen } = await renderAt(START);
    await expect
      .element(screen.getByRole('button', { name: 'Atlas에서 검색 (⌘ K)' }))
      .toBeEnabled();

    await userEvent.keyboard(SHORTCUT);
    const palette = screen.getByRole('dialog', { name: 'Atlas에서 검색' });
    await expect.element(palette.getByRole('combobox')).toHaveFocus();
    const recent = palette.getByRole('group', { name: '최근 연 문서' });
    await expect
      .element(recent.getByRole('option', { name: /정책 정의표\s*MIO/ }))
      .toHaveAttribute('aria-selected', 'true');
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
    expect(router.state.location.pathname).toBe(
      '/w/polaris/p/ATLAS/planning/prd',
    );
    expect(router.state.location.search).toEqual({ item: FR });
  });

  it('다른 프로젝트 결과를 눌러도 그 프로젝트 문서로 간다', async () => {
    const { screen, router } = await renderAt(START);
    await userEvent.keyboard(SHORTCUT);
    const palette = screen.getByRole('dialog', { name: 'Atlas에서 검색' });
    await palette.getByRole('combobox').fill('소켓');
    await palette.getByRole('option', { name: /소켓 재연결 A/ }).click();
    expect(router.state.location.pathname).toBe(
      '/w/polaris/p/MIO/planning/prd',
    );
  });

  it('결과가 하나도 없으면 결과 없음 안내를 보인다', async () => {
    result = EMPTY;
    const { screen } = await renderAt(START);
    await userEvent.keyboard(SHORTCUT);
    const palette = screen.getByRole('dialog', { name: 'Atlas에서 검색' });
    await palette.getByRole('combobox').fill('결재선');
    await expect
      .element(palette.getByText('"결재선"와 일치하는 결과가 없습니다'))
      .toBeVisible();
    expect(palette.getByRole('option').all()).toHaveLength(0);
  });

  it('기획 문서를 열면 최근 연 문서에 남는다', async () => {
    await renderAt('/w/polaris/p/ATLAS/planning/flow');
    await expect
      .poll(() => localStorage.getItem('polaris.recent-documents'))
      .toBe(
        JSON.stringify([{ ws: 'polaris', projectKey: 'ATLAS', kind: 'flow' }]),
      );
  });
});
