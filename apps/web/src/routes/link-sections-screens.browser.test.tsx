import { linkItems } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DOC,
  FR_1,
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  addLink,
  linkList,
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

let ids: HubIds;

beforeEach(() => {
  ids = seedStores();
  stubPlanningHub(OWNER_SHELL);
});

describe('화면 요소 연결 절 (AC-PE-09 · TR-3)', () => {
  useViewport(VIEWPORT);

  it('FR에서 화면 요소를 잇고 따라가면 요소 패널 "관련 요구사항 · 정책"에 FR 근거 행이 보이고, 누르면 FR로 간다', async () => {
    const { screen, router } = await renderAt(`${BASE}/prd?anchor=${FR_1}`);
    const frPanel = requirementPanel(screen);
    await addLink(frPanel, '저장', /화면 요소/);
    await linkList(frPanel).getByRole('link', { name: '저장' }).click();

    const related = screen
      .getByRole('complementary', { name: '저장' })
      .getByRole('region', { name: '관련 요구사항 · 정책' });
    await related.getByRole('link', { name: 'FR-01 · 공고 저장' }).click();
    await expect
      .element(requirementPanel(screen).getByText('FR-01 · 공고 저장'))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(`${BASE}/prd`);
  });
});

describe('스토리보드 기능 필터 · 흐름을 거친 연결 (SB-3 · SB-6 · W07 결정 5)', () => {
  useViewport(VIEWPORT);

  it('흐름 단계가 이은 화면만 기능으로 거르고, 그 단계의 FR은 "흐름을 거쳐 연결됨"으로 보인다', async () => {
    for (const [targetDocument, targetItem] of [
      [DOC.screens, ids.save],
      [DOC.prd, FR_1],
    ] as const) {
      linkItems(store('flow'), {
        source: ids.step,
        targetDocument,
        targetItem,
      });
    }
    const { screen } = await renderAt(`${BASE}/screens`);
    const list = screen.getByRole('article', { name: '공고 목록' });
    await expect.element(list).toBeVisible();
    await screen.getByRole('combobox', { name: '기능 · 요구사항' }).click();
    await screen.getByRole('option', { name: 'A · 흐름 1 · 1개 화면' }).click();
    await expect.element(list).not.toBeInTheDocument();
    const detail = screen.getByRole('article', { name: '공고 상세' });
    await expect.element(detail).toBeVisible();

    await detail.getByRole('button', { name: '기능 연결' }).click();
    const picker = screen.getByRole('dialog', { name: '공고 상세 기능 연결' });
    await expect
      .element(
        picker
          .getByRole('list', { name: '흐름을 거쳐 연결됨' })
          .getByText('FR-01 · 공고 저장'),
      )
      .toBeVisible();
  });
});
