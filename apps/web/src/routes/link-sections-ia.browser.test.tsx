import { deleteScreenNodes, linkItems } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DOC,
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  linkList,
  relatedPanel,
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
const IA = '/w/polaris/p/ATLAS/planning/ia';

let ids: HubIds;

beforeEach(() => {
  ids = seedStores();
  stubPlanningHub(OWNER_SHELL);
});

async function openRoot() {
  const opened = await renderAt(IA);
  await opened.screen.getByRole('group', { name: '알림톡 항목' }).click();
  return { ...opened, panel: relatedPanel(opened.screen) };
}

describe('IA 항목 연결 절 · 연결 화면 (IA-2 · IA-4 · IA-10 · W05 결정 6)', () => {
  useViewport(VIEWPORT);

  it('패널은 흐름 패널과 같은 틀: 머리 "관련 요구사항 · 정책" → 연결 절 → "항목 편집" 절', async () => {
    const { panel } = await openRoot();
    await expect.element(panel.getByText('서비스 · 알림톡')).toBeVisible();
    await expect
      .element(panel.getByRole('button', { name: '연결 추가' }))
      .toBeVisible();
    await expect
      .element(panel.getByRole('heading', { name: '항목 편집' }))
      .toBeVisible();
    await expect
      .element(panel.getByRole('button', { name: '하위 항목' }))
      .toBeVisible();
  });

  it('연결 화면을 고르면 연결 절에 보이고, `연결 화면 열기`로 그 화면에 가서 근거 행으로 돌아온다', async () => {
    const { screen, router, panel } = await openRoot();
    await panel.getByRole('combobox', { name: '연결 화면' }).click();
    await screen.getByRole('option', { name: 'AL-02 · 공고 상세' }).click();
    await expect
      .element(linkList(panel).getByRole('link', { name: 'AL-02 · 공고 상세' }))
      .toBeVisible();

    await panel.getByRole('button', { name: '연결 화면 열기' }).click();
    const frame = screen.getByRole('complementary', {
      name: 'AL-02 공고 상세',
    });
    await expect.element(frame).toBeVisible();
    expect(router.state.location.pathname).toContain('/planning/screens');

    await linkList(frame).getByRole('link', { name: '알림톡' }).click();
    await expect
      .element(relatedPanel(screen).getByText('서비스 · 알림톡'))
      .toBeVisible();
  });

  it('연결한 화면을 지우면 "삭제된 화면"으로 보인다 (IA-10)', async () => {
    linkItems(store('ia'), {
      source: ids.root,
      targetDocument: DOC.screens,
      targetItem: ids.detail,
    });
    const { panel } = await openRoot();
    const field = panel.getByRole('combobox', { name: '연결 화면' });
    await expect.element(field).toHaveTextContent('AL-02 · 공고 상세');
    deleteScreenNodes(store('screens'), [ids.detail]);
    await expect.element(field).toHaveTextContent('삭제된 화면');
    await expect
      .element(panel.getByRole('button', { name: '연결 화면 열기' }))
      .toBeDisabled();
  });

  it('`화면에서 가져오기`는 화면마다 항목을 만들어 잇고, 다시 눌러도 겹쳐 만들지 않는다 (IA-2)', async () => {
    const { screen } = await renderAt(IA);
    await screen.getByRole('button', { name: '화면에서 가져오기' }).click();
    await expect
      .element(screen.getByRole('group', { name: '공고 목록 항목' }))
      .toBeVisible();
    await screen
      .getByRole('toolbar', { name: '캔버스 도구' })
      .getByRole('button', { name: '화면에서 가져오기' })
      .click();
    expect(
      screen.getByRole('group', { name: '공고 상세 항목' }).elements(),
    ).toHaveLength(1);

    await screen.getByRole('group', { name: '공고 상세 항목' }).click();
    await expect
      .element(
        relatedPanel(screen).getByRole('combobox', { name: '연결 화면' }),
      )
      .toHaveTextContent('AL-02 · 공고 상세');
  });
});
