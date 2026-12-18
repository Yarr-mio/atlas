import { deleteScreenNodes, linkItems } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
const STEP = '시작 단계';
const STEP_NAME = 'A · 흐름 1 · 시작';

let ids: HubIds;

beforeEach(() => {
  ids = seedStores();
  stubPlanningHub(OWNER_SHELL);
});

async function openStep() {
  const opened = await renderAt(`${BASE}/flow`);
  await opened.screen.getByRole('group', { name: STEP }).click();
  return { ...opened, panel: relatedPanel(opened.screen) };
}

describe('흐름 단계 연결 절 · 연결할 화면 · 요소 (AC-PE-08 · FL-8 · FL-12 · SP-11)', () => {
  useViewport(VIEWPORT);

  it('단계에 화면 · 요소를 잇고 `연결 명세 열기`로 요소의 연결 명세에, `화면 열기`로 원본 화면에 간다', async () => {
    const { screen, router, panel } = await openStep();
    await expect.element(panel.getByText(STEP_NAME)).toBeVisible();
    await panel.getByRole('combobox', { name: '연결할 화면' }).click();
    await screen.getByRole('option', { name: 'AL-02 · 공고 상세' }).click();
    await panel.getByRole('combobox', { name: '연결할 요소' }).click();
    await screen.getByRole('option', { name: '저장', exact: true }).click();
    await expect
      .element(linkList(panel).getByRole('link', { name: '저장' }))
      .toBeVisible();

    await panel.getByRole('button', { name: '연결 명세 열기' }).click();
    await expect
      .element(screen.getByRole('complementary', { name: '저장' }))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(`${BASE}/screens`);

    router.history.back();
    await screen.getByRole('group', { name: STEP }).click();
    await relatedPanel(screen)
      .getByRole('button', { name: '화면 열기' })
      .click();
    await expect
      .element(screen.getByRole('complementary', { name: 'AL-02 공고 상세' }))
      .toBeVisible();
  });

  it('연결한 화면을 지우면 단계에 "연결한 화면이 삭제되었습니다"가 뜬다 (FL-12)', async () => {
    linkItems(store('flow'), {
      source: ids.step,
      targetDocument: DOC.screens,
      targetItem: ids.detail,
    });
    const { panel } = await openStep();
    const field = panel.getByRole('combobox', { name: '연결할 화면' });
    await expect.element(field).toHaveTextContent('AL-02 · 공고 상세');
    deleteScreenNodes(store('screens'), [ids.detail]);
    await expect
      .element(panel.getByText('연결한 화면이 삭제되었습니다'))
      .toBeVisible();
    await expect.element(field).toHaveTextContent('삭제된 화면');
  });

  it('연결을 따라 흐름 단계에 도착하면 그 단계를 고른다 (TR-2)', async () => {
    linkItems(store('prd'), {
      source: FR_1,
      targetDocument: DOC.flow,
      targetItem: ids.step,
    });
    const { screen } = await renderAt(`${BASE}/prd?anchor=${FR_1}`);
    await linkList(requirementPanel(screen))
      .getByRole('link', { name: '시작' })
      .click();
    await expect
      .element(relatedPanel(screen).getByText(STEP_NAME))
      .toBeVisible();
  });
});

/** 패널(aside)의 보이는 자리 안에 요소가 다 들어 있는지 */
const insidePanel = (panel: Element, element: Element): boolean => {
  const outer = panel.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  return inner.top >= outer.top && inner.bottom <= outer.bottom;
};

describe('`연결 명세 열기` 도착 패널 스크롤 (결정 8 · 브리핑 #29 · SP-11)', () => {
  useViewport(VIEWPORT);

  it('흐름 단계에서 `연결 명세 열기`로 오면 요소 패널이 연결 명세 절 머리까지 스크롤된다', async () => {
    const { screen, panel } = await openStep();
    await panel.getByRole('combobox', { name: '연결할 화면' }).click();
    await screen.getByRole('option', { name: 'AL-02 · 공고 상세' }).click();
    await panel.getByRole('combobox', { name: '연결할 요소' }).click();
    await screen.getByRole('option', { name: '저장', exact: true }).click();

    await panel.getByRole('button', { name: '연결 명세 열기' }).click();
    const element = screen.getByRole('complementary', { name: '저장' });
    const head = element.getByRole('button', { name: '연결 명세' });
    await expect.element(head).toHaveAttribute('aria-expanded', 'true');
    await vi.waitFor(() =>
      expect(insidePanel(element.element(), head.element())).toBe(true),
    );
  });
});
