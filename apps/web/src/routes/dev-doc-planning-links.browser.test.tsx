import { linkItems, selectLinks } from '@polaris/doc-model';
import { ErrorCode } from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import {
  FR_1,
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  requirementPanel,
  stubPlanningHub,
} from '@/editors/links/testing/planning-hub-api';
import {
  devHub,
  type DevHubDocs,
  devLink,
  holdPlanningLinks,
  resetDevHub,
} from '@/editors/links/testing/planning-hub-dev';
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
const BASE = '/w/polaris/p/ATLAS';
const DOC_TITLE = '공고 저장 API 명세';
const SAVE_REJECTED = {
  status: 409,
  body: {
    code: ErrorCode.DevLinkSaveRejected,
    detail: '기획 문서에 저장할 수 없는 내용이 있습니다.',
  },
};

let ids: HubIds;
let docs: DevHubDocs;

beforeEach(() => {
  ids = seedStores();
  docs = resetDevHub();
  stubPlanningHub(OWNER_SHELL);
});

describe('개발 문서 속성 패널의 기획 줄 (D01 · CD-3)', () => {
  useViewport(VIEWPORT);

  it('`연결 추가`로 FR을 이으면 기획 문서에 들어가고, 풀 수 있고, 누르면 그 FR로 간다', async () => {
    const { screen, router } = await renderAt(
      `${BASE}/docs/${docs.inProgress}`,
    );
    const links = screen.getByRole('region', { name: '연결' });
    await links.getByRole('button', { name: '연결 추가' }).click();
    await links.getByRole('button', { name: /공고 저장/ }).click();
    const planning = links.getByRole('list', { name: '연결된 기획 항목' });
    const requirement = planning.getByRole('link', {
      name: 'PRD FR-01 · 공고 저장',
    });
    await expect.element(requirement).toBeVisible();
    expect(selectLinks(store('prd'))).toMatchObject([
      devLink(FR_1, docs.inProgress),
    ]);

    await planning.getByRole('button', { name: /연결 해제/ }).click();
    await expect.element(planning).not.toBeInTheDocument();
    await expect.poll(() => selectLinks(store('prd'))).toEqual([]);

    await links.getByRole('button', { name: '연결 추가' }).click();
    await links.getByRole('button', { name: /공고 저장/ }).click();
    await requirement.click();
    await expect
      .element(requirementPanel(screen).getByText('FR-01 · 공고 저장'))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(`${BASE}/planning/prd`);
    await expect
      .element(requirementPanel(screen).getByRole('link', { name: DOC_TITLE }))
      .toBeVisible();
  });

  it('화면도 후보에서 골라 이을 수 있다', async () => {
    const { screen } = await renderAt(`${BASE}/docs/${docs.inProgress}`);
    const links = screen.getByRole('region', { name: '연결' });
    await links.getByRole('button', { name: '연결 추가' }).click();
    await links.getByRole('combobox', { name: '유형' }).click();
    await page.getByRole('option', { name: '화면' }).click();
    await links.getByRole('button', { name: /공고 상세/ }).click();
    await expect
      .element(links.getByRole('link', { name: /AL-02 · 공고 상세/ }))
      .toBeVisible();
    expect(selectLinks(store('screens'))).toMatchObject([
      devLink(ids.detail, docs.inProgress),
    ]);
  });

  it('기획 문서 저장이 거절되면 이유를 알리고, 해제하던 줄이 돌아온다', async () => {
    linkItems(store('prd'), devLink(FR_1, docs.inProgress));
    devHub.rejection = SAVE_REJECTED;
    const { screen } = await renderAt(`${BASE}/docs/${docs.inProgress}`);
    const links = screen.getByRole('region', { name: '연결' });
    const requirement = links.getByRole('link', { name: /FR-01/ });
    await links.getByRole('button', { name: /FR-01.*연결 해제/ }).click();
    await expect
      .element(links.getByRole('alert'))
      .toHaveTextContent(SAVE_REJECTED.body.detail);
    await expect.element(requirement).toBeVisible();

    devHub.rejection = null;
    await links.getByRole('button', { name: /FR-01.*연결 해제/ }).click();
    await expect.element(requirement).not.toBeInTheDocument();
    expect(links.getByRole('alert').query()).toBeNull();
  });

  it('해제가 밀린 동안 목록을 다시 읽어도 푼 줄이 돌아오지 않는다', async () => {
    linkItems(store('prd'), devLink(FR_1, docs.inProgress));
    const { screen, router } = await renderAt(
      `${BASE}/docs/${docs.inProgress}`,
    );
    const links = screen.getByRole('region', { name: '연결' });
    const requirement = links.getByRole('link', { name: /FR-01/ });
    const release = holdPlanningLinks();
    await links.getByRole('button', { name: /FR-01.*연결 해제/ }).click();
    await expect.element(requirement).not.toBeInTheDocument();
    linkItems(store('screens'), devLink(ids.detail, docs.inProgress));
    await router.options.context.queryClient.invalidateQueries();
    await expect
      .element(links.getByRole('link', { name: /AL-02/ }))
      .toBeVisible();
    expect(requirement.query()).toBeNull();
    release();
    await expect.poll(() => selectLinks(store('prd'))).toEqual([]);
  });

  it('목록을 불러오지 못하면 "없음"이 아니라 실패를 알리고 `다시 시도`로 읽는다', async () => {
    linkItems(store('prd'), devLink(FR_1, docs.inProgress));
    devHub.readsFail = true;
    const { screen } = await renderAt(`${BASE}/docs/${docs.inProgress}`);
    const links = screen.getByRole('region', { name: '연결' });
    await expect
      .element(links.getByText('기획 연결을 불러오지 못했습니다.'))
      .toBeVisible();
    const row = links
      .getByText('기획', { exact: true })
      .element().parentElement;
    expect(row?.textContent).not.toContain('없음');
    devHub.readsFail = false;
    await links.getByRole('button', { name: '다시 시도' }).click();
    await expect
      .element(links.getByRole('link', { name: /FR-01/ }))
      .toBeVisible();
  });

  it('잇달아 풀 때 앞의 것이 거절되면 뒤의 것이 되어도 이유가 보이고 앞의 줄이 돌아온다', async () => {
    linkItems(store('prd'), devLink(FR_1, docs.inProgress));
    linkItems(store('screens'), devLink(ids.detail, docs.inProgress));
    const { screen } = await renderAt(`${BASE}/docs/${docs.inProgress}`);
    const links = screen.getByRole('region', { name: '연결' });
    const release = holdPlanningLinks([SAVE_REJECTED]);
    await links.getByRole('button', { name: /FR-01.*연결 해제/ }).click();
    await links.getByRole('button', { name: /AL-02.*연결 해제/ }).click();
    release();
    await expect
      .element(links.getByRole('alert'))
      .toHaveTextContent(SAVE_REJECTED.body.detail);
    await expect
      .element(links.getByRole('link', { name: /FR-01/ }))
      .toBeVisible();
    await expect.poll(() => selectLinks(store('screens'))).toEqual([]);
    expect(selectLinks(store('prd'))).toHaveLength(1);
  });
});
