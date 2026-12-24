import { addPrdRow, deletePrdRow, linkItems } from '@polaris/doc-model';
import type { PlanningKind } from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import {
  DOC,
  FR_1,
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  linkList,
  relatedPanel,
  requirementPanel,
  type Scope,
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

const VIEWPORT = { width: 1440, height: 900 };
const BASE = '/w/polaris/p/ATLAS/planning';
const FR_NAME = 'FR-01 · 공고 저장';
const ROW_NAME = 'P-1 · 회원 보관';

let ids: HubIds;

beforeEach(() => {
  ids = seedStores();
  stubPlanningHub(OWNER_SHELL);
});

function linkToFr(kind: PlanningKind, source: string): void {
  linkItems(store(kind), {
    source,
    targetDocument: DOC.prd,
    targetItem: FR_1,
  });
}

/** PRD에서 FR-01의 연결 패널을 손으로 열고 정책 행 칩으로 떠난다 */
async function leaveRequirement() {
  linkItems(store('prd'), {
    source: FR_1,
    targetDocument: DOC.policy,
    targetItem: ids.policyRow,
  });
  const opened = await renderAt(`${BASE}/prd`);
  const { screen, router } = opened;
  await screen
    .getByRole('table', { name: '기능 요구사항' })
    .getByRole('button', { name: '연결' })
    .first()
    .click();
  await linkList(requirementPanel(screen))
    .getByRole('link', { name: ROW_NAME })
    .click();
  await expect.element(relatedPanel(screen).getByText(ROW_NAME)).toBeVisible();
  expect(router.state.location.pathname).toBe(`${BASE}/policy`);
  return opened;
}

interface PanelCase {
  kind: PlanningKind;
  item: () => string;
  panel: (screen: Scope) => Locator;
}

const PANELS: readonly PanelCase[] = [
  { kind: 'policy', item: () => ids.policyRow, panel: relatedPanel },
  { kind: 'flow', item: () => ids.step, panel: relatedPanel },
  { kind: 'ia', item: () => ids.root, panel: relatedPanel },
  {
    kind: 'screens',
    item: () => ids.save,
    panel: (screen) => screen.getByRole('complementary', { name: '저장' }),
  },
];

describe('연결 칩으로 떠났다가 뒤로 오기 (W14-fix3)', () => {
  useViewport(VIEWPORT);

  it('PRD: 뒤로 한 번에 보던 요구사항의 연결 패널로, 앞으로 가면 갔던 정책 행으로 돌아온다', async () => {
    const { screen, router } = await leaveRequirement();
    expect(router.history.length).toBe(2);

    router.history.back();
    const panel = requirementPanel(screen);
    await expect.element(panel.getByText(FR_NAME)).toBeVisible();
    await expect
      .element(
        screen
          .getByRole('table', { name: '기능 요구사항' })
          .getByRole('button', { name: '연결' })
          .first(),
      )
      .toHaveAttribute('aria-pressed', 'true');
    expect(router.state.location.href).toBe(`${BASE}/prd`);

    router.history.forward();
    await expect
      .element(relatedPanel(screen).getByText(ROW_NAME))
      .toBeVisible();
    expect(router.state.location.href).toBe(`${BASE}/policy`);
    router.history.back();
    await expect.element(panel.getByText(FR_NAME)).toBeVisible();
    expect(router.history.length).toBe(2);
  });

  it('그사이 요구사항이 지워졌으면 안내 없이 문서만 연다', async () => {
    addPrdRow(store('prd'), 'functional');
    const { screen, router } = await leaveRequirement();
    deletePrdRow(store('prd'), FR_1);
    router.history.back();
    await expect
      .element(screen.getByText('제품 요구사항 명세서'))
      .toBeVisible();
    await expect
      .element(screen.getByRole('table', { name: '기능 요구사항' }))
      .toBeVisible();
    await expect.element(requirementPanel(screen)).not.toBeInTheDocument();
    await expect
      .element(screen.getByText('삭제된 항목입니다'))
      .not.toBeInTheDocument();
  });

  it('돌아온 뒤 다른 항목을 열었으면 다음에 돌아올 때 그 항목을 연다', async () => {
    linkToFr('policy', ids.policyRow);
    const { screen, router } = await renderAt(
      `${BASE}/policy?anchor=${ids.policyRow}`,
    );
    await expect
      .element(relatedPanel(screen).getByText(ROW_NAME))
      .toBeVisible();
    await screen.getByRole('button', { name: '2행 연결 편집' }).click();
    await expect
      .element(relatedPanel(screen).getByText('P-2 · 탈퇴 보관'))
      .toBeVisible();
    await router.navigate({
      to: '/w/$ws/p/$projectKey/planning/$kind',
      params: { ws: 'polaris', projectKey: 'ATLAS', kind: 'prd' },
    });
    await expect
      .element(screen.getByText('제품 요구사항 명세서'))
      .toBeVisible();
    router.history.back();
    await expect
      .element(relatedPanel(screen).getByText('P-2 · 탈퇴 보관'))
      .toBeVisible();
  });

  it.each(PANELS)(
    '$kind: FR 칩으로 갔다가 뒤로 한 번에 보던 항목의 패널로 돌아온다',
    async ({ kind, item, panel }) => {
      linkToFr(kind, item());
      const { screen, router } = await renderAt(
        `${BASE}/${kind}?anchor=${item()}`,
      );
      await panel(screen).getByRole('link', { name: FR_NAME }).click();
      await expect
        .element(requirementPanel(screen).getByText(FR_NAME))
        .toBeVisible();
      expect(router.history.length).toBe(2);

      router.history.back();
      await expect
        .element(panel(screen).getByRole('link', { name: FR_NAME }))
        .toBeVisible();
      expect(router.state.location.pathname).toBe(`${BASE}/${kind}`);
      expect(router.state.location.search).not.toHaveProperty('anchor');
    },
  );

  it('스토리보드 카드의 FR 칩으로 떠났으면 뒤로 와도 스토리보드다', async () => {
    linkToFr('screens', ids.detail);
    const { screen, router } = await renderAt(`${BASE}/screens`);
    const card = screen.getByRole('article', { name: '공고 상세' });
    await card.getByRole('link', { name: FR_NAME }).click();
    await expect
      .element(requirementPanel(screen).getByText(FR_NAME))
      .toBeVisible();
    router.history.back();
    await expect.element(card).toBeVisible();
    expect(router.state.location.search).toEqual({});
  });
});
