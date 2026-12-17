import { RouterProvider } from '@tanstack/react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page, type Locator, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type * as Y from 'yjs';
import { linkedSpecSearch } from '@/features/planning-document';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, routerAt } from '@/routes/testing/render-route';

interface FakeProviderOptions {
  document: Y.Doc;
  onSynced?: (data: { state: boolean }) => void;
}

/**
 * 서버 없이 문서 연결을 흉내 낸다. 받은 문서마다 PRD(FR-01 공고 저장 · FR-02 상세 다시 열기)와
 * 화면 설계(공고 목록 · 메모 · 공고 상세, 디스크립션) 첫 내용을 넣고 곧바로 동기화됐다고 알린다
 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const model = await import('@polaris/doc-model');
  const { seedStoryboard } =
    await import('@/editors/storyboard/testing/storyboard-fixture');
  const addRequirement = (doc: Y.Doc, title: string) => {
    const rowId = model.addPrdRow(doc, 'functional');
    model.setPrdCell(doc, { rowId, column: 'title' }, title);
  };
  class FakeProvider {
    readonly awareness = null;

    constructor({ document, onSynced }: FakeProviderOptions) {
      model.ensureSchemaVersion(document);
      model.seedPrd(document, {
        product: '알림톡',
        author: '민석',
        writtenOn: '2026-12-16',
      });
      addRequirement(document, '공고 저장');
      addRequirement(document, '상세 다시 열기');
      seedStoryboard(document);
      queueMicrotask(() => onSynced?.({ state: true }));
    }

    destroy(): void {}
  }
  return { ...original, HocuspocusProvider: FakeProvider };
});

const SCREENS = '/w/polaris/p/ATLAS/planning/screens';
const VIEWPORT = { width: 1440, height: 900 };

beforeEach(() => {
  stubShellApi(OWNER_SHELL, readProjects(fakeProjects()));
});

async function openStoryboard() {
  const router = routerAt(SCREENS);
  const screen = await render(<RouterProvider router={router} />);
  const detail = screen.getByRole('article', { name: '공고 상세' });
  await expect.element(detail).toBeVisible();
  return { router, screen, detail };
}

const tabOf = (screen: Locator, name: string) =>
  screen.getByRole('tablist', { name: '화면 설계 보기' }).getByRole('tab', {
    name,
  });

const framePanel = (screen: Locator) =>
  screen.getByRole('complementary', { name: 'AL-02 공고 상세' });

describe('화면 설계 스토리보드 → 디자인 캔버스 (AC-PE-02 · SB-4 · SB-5 · SB-9)', () => {
  useViewport(VIEWPORT);

  it('화면 설계를 열면 스토리보드가 먼저, 탭으로 캔버스에 가고 돌아온다', async () => {
    const { router, screen } = await openStoryboard();
    await expect
      .element(tabOf(screen.locator, '스토리보드'))
      .toHaveAttribute('aria-selected', 'true');
    await expect
      .element(screen.getByRole('heading', { name: '스토리보드', level: 2 }))
      .toBeVisible();

    await tabOf(screen.locator, '디자인 캔버스').click();
    expect(router.state.location.search).toEqual({ view: 'canvas' });
    await expect.element(screen.getByText('화면 2 · 레이어 6')).toBeVisible();

    await tabOf(screen.locator, '스토리보드').click();
    await expect
      .element(screen.getByRole('article', { name: '공고 목록' }))
      .toBeVisible();
  });

  it('카드 ↗는 디자인 캔버스로 가서 그 프레임을 골라 패널을 연다', async () => {
    const { router, screen, detail } = await openStoryboard();
    await detail
      .getByRole('button', { name: '디자인 캔버스에서 열기' })
      .click();
    await expect
      .element(tabOf(screen.locator, '디자인 캔버스'))
      .toHaveAttribute('aria-selected', 'true');
    expect(router.state.location.search).toEqual({ view: 'canvas' });
    await expect.element(framePanel(screen.locator)).toBeVisible();
  });

  it('디스크립션 번호를 누르면 캔버스에서 그 핀을 고른다', async () => {
    const { screen, detail } = await openStoryboard();
    await detail
      .getByRole('button', { name: '디스크립션 01 캔버스에서 보기' })
      .click();
    await expect
      .element(screen.getByRole('complementary', { name: '저장' }))
      .toBeVisible();
    await expect
      .element(
        screen.getByRole('button', {
          name: 'AL-02 공고 상세 · 번호 핀 01',
          exact: true,
          pressed: true,
        }),
      )
      .toBeVisible();
  });

  it('`＋ 디스크립션 추가`는 캔버스에서 그 프레임을 고르고 화면 디스크립션 새 입력칸에 커서를 둔다', async () => {
    const { screen, detail } = await openStoryboard();
    await detail.getByRole('button', { name: '디스크립션 추가' }).click();
    const panel = framePanel(screen.locator);
    await expect.element(panel).toBeVisible();
    const title = panel
      .getByRole('region', { name: '화면 디스크립션' })
      .getByRole('textbox', { name: '디스크립션 제목' });
    await expect.element(title).toHaveFocus();

    await title.fill('저장 화면 설명');
    await panel.getByRole('button', { name: '추가', exact: true }).click();
    await tabOf(screen.locator, '스토리보드').click();
    await expect
      .element(
        screen
          .getByRole('article', { name: '공고 상세' })
          .getByText('저장 화면 설명'),
      )
      .toBeVisible();
  });

  it('PRD 요구사항을 읽어 기능 연결 · 필터에 쓴다(SB-3 · SB-6)', async () => {
    const { screen, detail } = await openStoryboard();
    await detail.getByRole('button', { name: '기능 연결' }).click();
    await page
      .getByRole('dialog', { name: '공고 상세 기능 연결' })
      .getByRole('checkbox', { name: 'FR-02 · 상세 다시 열기' })
      .click();
    await expect
      .element(detail.getByRole('list', { name: '연결된 기능 · 요구사항' }))
      .toHaveTextContent('FR-02 · 상세 다시 열기');
    await userEvent.keyboard('{Escape}');

    await screen.getByRole('combobox', { name: '기능 · 요구사항' }).click();
    await page
      .getByRole('option', { name: 'FR-02 · 상세 다시 열기 · 1개 화면' })
      .click();
    await expect
      .poll(() =>
        screen
          .getByRole('list', { name: '화면 카드' })
          .getByRole('article')
          .elements()
          .map((card) => card.getAttribute('aria-label')),
      )
      .toEqual(['공고 상세']);
  });

  it('요구사항 칩은 그 FR 주소(?anchor=)로 가는 링크다 (AC-PE-02 · TR-2)', async () => {
    const { router, detail } = await openStoryboard();
    await detail.getByRole('button', { name: '기능 연결' }).click();
    await page
      .getByRole('dialog', { name: '공고 상세 기능 연결' })
      .getByRole('checkbox', { name: 'FR-02 · 상세 다시 열기' })
      .click();
    await userEvent.keyboard('{Escape}');
    const chip = detail
      .getByRole('list', { name: '연결된 기능 · 요구사항' })
      .getByRole('link', { name: 'FR-02 · 상세 다시 열기' });
    await expect
      .element(chip)
      .toHaveAttribute(
        'href',
        expect.stringMatching(/\/w\/polaris\/p\/ATLAS\/planning\/prd\?anchor=/),
      );
    await chip.click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe('/w/polaris/p/ATLAS/planning/prd');
  });
});

describe('항목 주소로 화면 설계 열기 (C-6 · TR-2 · ?anchor=)', () => {
  useViewport(VIEWPORT);

  it('?anchor=<화면>으로 가면 디자인 캔버스에서 그 화면을 고르고 주소에서 anchor를 뺀다', async () => {
    const router = routerAt(`${SCREENS}?view=canvas`);
    const screen = await render(<RouterProvider router={router} />);
    await expect.element(screen.getByText('화면 2 · 레이어 6')).toBeVisible();
    const frame = [
      ...screen.container.querySelectorAll<HTMLElement>('.react-flow__node'),
    ].find((node) => node.textContent?.includes('공고 상세'));
    const nodeId = frame?.dataset['id'] ?? '';
    expect(nodeId).not.toBe('');

    await router.navigate({ to: '.', search: { anchor: nodeId } });
    await expect.element(framePanel(screen.locator)).toBeVisible();
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ view: 'canvas' });
  });
});

describe('흐름 단계 주소로 연결 명세 열기 (SP-11 · ?spec=)', () => {
  useViewport(VIEWPORT);

  it('?view=canvas&spec=<노드>로 가면 그 노드를 고르고 연결 명세를 펼친 뒤 주소에서 spec을 뺀다', async () => {
    const router = routerAt(`${SCREENS}?view=canvas`);
    const screen = await render(<RouterProvider router={router} />);
    await expect.element(screen.getByText('화면 2 · 레이어 6')).toBeVisible();
    const first =
      screen.container.querySelector<HTMLElement>('.react-flow__node');
    const nodeId = first?.dataset['id'] ?? '';
    expect(nodeId).not.toBe('');

    await router.navigate({
      to: '.',
      search: { ...linkedSpecSearch(nodeId) },
    });
    const toggle = screen
      .getByRole('complementary')
      .last()
      .getByRole('button', { name: '연결 명세' });
    await expect.element(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect
      .poll(() => router.state.location.search)
      .toEqual({ view: 'canvas' });
  });
});
