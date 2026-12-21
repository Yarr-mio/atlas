import { linkItems } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Locator, userEvent } from 'vitest/browser';
import {
  DOC,
  FR_1,
  holdSaves,
  type HubIds,
  releaseSaves,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  addLink,
  linkList,
  relatedPanel,
  requirementPanel,
  stubPlanningHub,
} from '@/editors/links/testing/planning-hub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

/** 서버 없이 문서 연결을 흉내 낸다: 저장된 다섯 문서와 주고받는다 */
vi.mock('@hocuspocus/provider', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@hocuspocus/provider')>();
  const { hubProvider } = await import('@/editors/links/testing/planning-hub');
  return {
    ...original,
    HocuspocusProvider: hubProvider(original.WebSocketStatus.Connected),
  };
});

const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
const VIEWPORT = { width: 1440, height: 900 };
const BASE = '/w/polaris/p/ATLAS/planning';
/** 행 번호 칸에서 `연결 편집`이 아닌 번호 자리 */
const NUMBER_SPOT = { position: { x: 30, y: 8 } };

let ids: HubIds;

beforeEach(() => {
  ids = seedStores();
  stubPlanningHub(OWNER_SHELL);
});

function linkFrToRow() {
  linkItems(store('prd'), {
    source: FR_1,
    targetDocument: DOC.policy,
    targetItem: ids.policyRow,
  });
}

/** 행 번호를 눌러 그 행을 고르고 Delete */
async function deleteRow(screen: Locator, grid: Locator, name: string) {
  await grid.getByRole('rowheader', { name }).click(NUMBER_SPOT);
  await expect
    .element(screen.getByRole('button', { name: '선택 행 삭제' }))
    .toBeVisible();
  await userEvent.keyboard('{Delete}');
}

const rowCount = (grid: Locator) => grid.getByRole('rowheader').elements();

describe('정책 행 연결 절 (POL-12 · TR-1 ~ 3)', () => {
  useViewport(VIEWPORT);

  it('`연결 편집`으로 FR을 잇고 따라가면 FR이 열리고, FR 쪽 근거 행으로 그 정책 행에 돌아온다', async () => {
    const { screen, router } = await renderAt(`${BASE}/policy`);
    await screen.getByRole('button', { name: '1행 연결 편집' }).click();
    const panel = relatedPanel(screen);
    await expect.element(panel.getByText('P-1 · 회원 보관')).toBeVisible();

    await addLink(panel, 'FR', /공고 저장/);
    await linkList(panel)
      .getByRole('link', { name: 'FR-01 · 공고 저장' })
      .click();
    const frPanel = requirementPanel(screen);
    await expect.element(frPanel.getByText('FR-01 · 공고 저장')).toBeVisible();
    expect(router.state.location.pathname).toBe(`${BASE}/prd`);

    await linkList(frPanel)
      .getByRole('link', { name: 'P-1 · 회원 보관' })
      .click();
    await expect
      .element(relatedPanel(screen).getByText('P-1 · 회원 보관'))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(`${BASE}/policy`);
  });
});

describe('연결된 정책 행 삭제 (AC-PE-05 · AC-PE-10 · POL-13)', () => {
  useViewport(VIEWPORT);

  it('연결 없는 행은 바로, FR이 이은 행은 "연결 1개가 끊깁니다" 확인 뒤 지우고 ⌘Z로 돌아온다', async () => {
    linkFrToRow();
    const { screen } = await renderAt(`${BASE}/policy`);
    const grid = screen.getByRole('grid', { name: '회원 표' });
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(2));

    await deleteRow(screen.locator, grid, '2행');
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(1));
    expect(
      screen.getByRole('dialog', { name: '정책 행 삭제' }).query(),
    ).toBeNull();

    await deleteRow(screen.locator, grid, '1행');
    const dialog = screen.getByRole('dialog', { name: '정책 행 삭제' });
    await expect.element(dialog.getByText(/연결 1개가 끊깁니다/)).toBeVisible();
    await dialog.getByRole('button', { name: '삭제' }).click();
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(0));

    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(1));
  });

  it('지운 정책 행은 FR 쪽에서 "삭제된 항목"과 마지막 이름 · 코드로 남는다', async () => {
    linkFrToRow();
    const { screen } = await renderAt(`${BASE}/policy`);
    const grid = screen.getByRole('grid', { name: '회원 표' });
    await deleteRow(screen.locator, grid, '1행');
    await screen
      .getByRole('dialog', { name: '정책 행 삭제' })
      .getByRole('button', { name: '삭제' })
      .click();
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(1));

    const prd = await renderAt(`${BASE}/prd?anchor=${FR_1}`);
    const list = linkList(requirementPanel(prd.screen));
    await expect.element(list.getByText('삭제된 항목')).toBeVisible();
    await expect.element(list.getByText('P-1 · 회원 보관')).toBeVisible();
  });
});

describe('정책 행에서 단 연결의 출발 행 삭제 (TR-5 · W08 결정 4)', () => {
  useViewport(VIEWPORT);

  it('정책 행 → FR 연결의 정책 행을 지우면 FR 근거 행이 "삭제된 항목"으로 남고, 정책 정의표 ⌘Z로 원래 근거 행이 돌아온다', async () => {
    linkItems(store('policy'), {
      source: ids.policyRow,
      targetDocument: DOC.prd,
      targetItem: FR_1,
    });
    const policy = await renderAt(`${BASE}/policy`);
    const grid = policy.screen.getByRole('grid', { name: '회원 표' });
    await deleteRow(policy.screen.locator, grid, '1행');
    await policy.screen
      .getByRole('dialog', { name: '정책 행 삭제' })
      .getByRole('button', { name: '삭제' })
      .click();
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(1));

    const prd = await renderAt(`${BASE}/prd?anchor=${FR_1}`);
    const gone = linkList(requirementPanel(prd.screen));
    await expect.element(gone.getByText('삭제된 항목')).toBeVisible();
    await expect.element(gone.getByText('P-1 · 회원 보관')).toBeVisible();
    expect(gone.getByRole('link').elements()).toHaveLength(0);
    expect(gone.getByRole('button').elements()).toHaveLength(0);
    await prd.screen.unmount();

    await userEvent.keyboard(`{${MOD}>}z{/${MOD}}`);
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(2));
    const back = await renderAt(`${BASE}/prd?anchor=${FR_1}`);
    const restored = linkList(requirementPanel(back.screen));
    await expect
      .element(restored.getByRole('link', { name: 'P-1 · 회원 보관' }))
      .toBeVisible();
    expect(restored.getByText('삭제된 항목').query()).toBeNull();
  });
});

describe('연결 수를 확인하지 못할 때 (POL-13 · 리뷰 권함 ②)', () => {
  useViewport(VIEWPORT);

  it('들어온 연결 조회가 실패하면 바로 지우지 않고 "연결 수를 확인하지 못했습니다" 확인을 거친다', async () => {
    const { screen } = await renderAt(`${BASE}/policy`);
    const grid = screen.getByRole('grid', { name: '회원 표' });
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(2));
    const fetchSpy = vi.mocked(globalThis.fetch);
    const answer = fetchSpy.getMockImplementation();
    fetchSpy.mockImplementation((input, init) =>
      String(input instanceof Request ? input.url : input).includes('/incoming')
        ? Promise.resolve(new Response(null, { status: 500 }))
        : (answer?.(input, init) ?? Promise.reject(new Error('no stub'))),
    );

    await deleteRow(screen.locator, grid, '2행');
    const dialog = screen.getByRole('dialog', { name: '정책 행 삭제' });
    await expect
      .element(dialog.getByText(/연결 수를 확인하지 못했습니다/))
      .toBeVisible();
    expect(rowCount(grid)).toHaveLength(2);
    await dialog.getByRole('button', { name: '취소' }).click();
    expect(rowCount(grid)).toHaveLength(2);
  });

  it('FR에서 이은 직후(저장 · 투영 전) 그 정책 행을 지우면 "연결 수를 확인하지 못했습니다" 확인을 거치고, 투영되면 다시 연결 수로 묻는다', async () => {
    holdSaves();
    const { screen } = await renderAt(`${BASE}/prd?anchor=${FR_1}`);
    const panel = requirementPanel(screen);
    await addLink(panel, '회원', /회원 보관/);
    await linkList(panel)
      .getByRole('link', { name: 'P-1 · 회원 보관' })
      .click();
    const grid = screen.getByRole('grid', { name: '회원 표' });
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(2));

    await deleteRow(screen.locator, grid, '1행');
    const dialog = screen.getByRole('dialog', { name: '정책 행 삭제' });
    await expect
      .element(dialog.getByText(/연결 수를 확인하지 못했습니다/))
      .toBeVisible();
    await dialog.getByRole('button', { name: '취소' }).click();
    expect(rowCount(grid)).toHaveLength(2);

    releaseSaves();
    await deleteRow(screen.locator, grid, '2행');
    await vi.waitFor(() => expect(rowCount(grid)).toHaveLength(1));
    await deleteRow(screen.locator, grid, '1행');
    await expect
      .element(
        screen
          .getByRole('dialog', { name: '정책 행 삭제' })
          .getByText(/연결 1개가 끊깁니다/),
      )
      .toBeVisible();
  });
});
