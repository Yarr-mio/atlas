import { deletePrdRow, linkItems } from '@polaris/doc-model';
import type { FixedDevDocKind } from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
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
  contractItem,
  seedApi,
  seedErd,
} from '@/editors/links/testing/planning-hub-contracts';
import {
  devHub,
  devLink,
  resetDevHub,
} from '@/editors/links/testing/planning-hub-dev';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

/** 서버 없이 문서 연결을 흉내 낸다: 기획 문서 다섯과 API 명세 · ERD */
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
const LIST = 'GET /saves';
const SAVE = 'POST /saves';
const TABLE = 'saved_posting';
const FR_CHIP = 'PRD FR-01 · 공고 저장';
const SCREEN_CHIP = '화면 AL-02 · 공고 상세';
/** 문서 패널에 바로 이은 항목의 이름 */
const DIRECT_SCREEN = '화면 설계 AL-02 · 공고 상세';
const INCOMING = '/link-targets/incoming';
const MANY = 60;
const SOURCES_FAILED = '이어진 기획 항목을 불러오지 못했습니다.';

let ids: HubIds;
let calls: ApiCall[];
const link = (kind: 'prd' | 'screens', source: string, name: string) =>
  linkItems(store(kind), {
    source,
    ...contractItem(name),
  });

beforeEach(() => {
  ids = seedStores();
  resetDevHub();
  calls = stubPlanningHub(OWNER_SHELL);
});

const devDocIdFor = (kind: FixedDevDocKind) =>
  devHub.docs.common.find((doc) => doc.kind === kind)?.id ?? '';

function openDoc(kind: FixedDevDocKind, heading?: string) {
  const id = devDocIdFor(kind);
  const search = heading ? `?heading=${encodeURIComponent(heading)}` : '';
  return renderAt(`${BASE}/docs/${id}${search}`);
}

const chips = (scope: Locator) =>
  scope.getByRole('list', { name: '이어진 기획 항목' });
const planningRow = (screen: Pick<Locator, 'getByRole'>) =>
  screen.getByRole('region', { name: '연결', exact: true });
const incomingCalls = () =>
  calls.filter(({ path }) => path.endsWith(INCOMING)).length;

describe('API 명세의 기획 연결 (D12)', () => {
  useViewport(VIEWPORT);

  it('이은 FR · 화면이 그 엔드포인트 아래 칩으로, 문서 패널에는 개수로 보인다', async () => {
    seedApi([LIST, SAVE]);
    link('prd', FR_1, SAVE);
    link('screens', ids.detail, SAVE);
    link('prd', FR_1, LIST);
    const { screen } = await openDoc('api_spec', SAVE);
    const detail = screen.getByRole('article', { name: SAVE });
    const section = detail.getByRole('region', { name: '기획 연결' });
    await expect
      .element(section.getByRole('link', { name: FR_CHIP }))
      .toBeVisible();
    await expect
      .element(section.getByRole('link', { name: SCREEN_CHIP }))
      .toBeVisible();
    await expect
      .element(planningRow(screen).getByText('FR · 화면 2곳에서 연결'))
      .toBeVisible();
  });

  it('칩을 누르면 그 항목으로 가고, 뒤로 오면 보던 엔드포인트다', async () => {
    seedApi([LIST, SAVE]);
    link('prd', FR_1, SAVE);
    const { screen, router } = await openDoc('api_spec');
    await screen
      .getByRole('navigation', { name: '엔드포인트 목록' })
      .getByRole('button', { name: /POST/ })
      .click();
    const detail = screen.getByRole('article', { name: SAVE });
    await chips(detail).getByRole('link', { name: FR_CHIP }).click();
    await expect
      .element(requirementPanel(screen).getByText('FR-01 · 공고 저장'))
      .toBeVisible();
    expect(router.state.location.pathname).toBe(`${BASE}/planning/prd`);

    router.history.back();
    await expect.element(detail).toBeVisible();
    expect(router.history.length).toBe(2);
  });

  it('이은 기획 항목이 없으면 칩 자리가 없고 문서 패널은 "없음"이다', async () => {
    seedApi([LIST, SAVE]);
    const { screen } = await openDoc('api_spec', SAVE);
    const label = planningRow(screen).getByText('기획', { exact: true });
    await expect
      .poll(() => label.query()?.parentElement?.textContent)
      .toBe('기획없음');
    await expect
      .element(screen.getByRole('article', { name: SAVE }))
      .toBeVisible();
    expect(
      screen.getByRole('region', { name: '기획 연결' }).query(),
    ).toBeNull();
  });

  it('지운 FR은 "삭제된 항목"과 마지막 이름으로 남아 눌리지 않고, 개수에서 빠진다', async () => {
    seedApi([LIST, SAVE]);
    link('prd', FR_1, SAVE);
    link('screens', ids.detail, SAVE);
    deletePrdRow(store('prd'), FR_1);
    const { screen } = await openDoc('api_spec', SAVE);
    const list = chips(screen.getByRole('article', { name: SAVE }));
    await expect
      .element(list.getByText(`삭제된 항목 · ${FR_CHIP}`))
      .toBeVisible();
    expect(list.getByRole('link').elements()).toHaveLength(1);
    await expect
      .element(planningRow(screen).getByText('FR · 화면 1곳에서 연결'))
      .toBeVisible();
  });

  it('엔드포인트 쪽 연결을 읽지 못하면 그 자리에만 실패가 보이고, 바로 이은 항목은 남아 풀 수 있다', async () => {
    seedApi([LIST, SAVE]);
    link('prd', FR_1, SAVE);
    linkItems(store('screens'), devLink(ids.detail, devDocIdFor('api_spec')));
    devHub.contractsFail = true;
    const { screen } = await openDoc('api_spec', SAVE);
    const row = planningRow(screen);
    const section = screen
      .getByRole('article', { name: SAVE })
      .getByRole('region', { name: '기획 연결' });
    await expect.element(row.getByText(SOURCES_FAILED)).toBeVisible();
    await expect.element(section.getByText(SOURCES_FAILED)).toBeVisible();
    await row
      .getByRole('button', { name: `${DIRECT_SCREEN} 연결 해제` })
      .click();
    await expect
      .element(row.getByRole('link', { name: DIRECT_SCREEN }))
      .not.toBeInTheDocument();

    devHub.contractsFail = false;
    await section.getByRole('button', { name: '다시 시도' }).click();
    await expect
      .element(section.getByRole('link', { name: FR_CHIP }))
      .toBeVisible();
    await expect.element(row.getByText('FR · 화면 1곳에서 연결')).toBeVisible();
  });

  it('칩에서 뒤로 온 뒤 같은 문서의 다른 엔드포인트 주소를 열면 그 엔드포인트다', async () => {
    seedApi([LIST, SAVE]);
    link('prd', FR_1, SAVE);
    const { screen, router } = await openDoc('api_spec', SAVE);
    const saved = screen.getByRole('article', { name: SAVE });
    await chips(saved).getByRole('link', { name: FR_CHIP }).click();
    await expect.element(requirementPanel(screen)).toBeVisible();
    router.history.back();
    await expect.element(saved).toBeVisible();

    await router.navigate({
      to: '/w/$ws/p/$projectKey/docs/$devDocId',
      params: {
        ws: 'polaris',
        projectKey: 'ATLAS',
        devDocId: devDocIdFor('api_spec'),
      },
      search: { heading: LIST },
    });
    await expect
      .element(screen.getByRole('article', { name: LIST }))
      .toBeVisible();
  });

  it('엔드포인트가 많아도, 다른 것을 골라도 연결은 한 번만 묻는다', async () => {
    seedApi([
      LIST,
      SAVE,
      ...Array.from({ length: MANY }, (_, index) => `GET /items/${index}`),
    ]);
    link('prd', FR_1, SAVE);
    link('screens', ids.detail, LIST);
    const { screen } = await openDoc('api_spec', SAVE);
    await expect
      .element(chips(screen.getByRole('article', { name: SAVE })))
      .toBeVisible();
    await screen
      .getByRole('navigation', { name: '엔드포인트 목록' })
      .getByRole('button', { name: 'GET /saves', exact: true })
      .click();
    await expect
      .element(
        chips(screen.getByRole('article', { name: LIST })).getByRole('link', {
          name: SCREEN_CHIP,
        }),
      )
      .toBeVisible();
    expect(incomingCalls()).toBe(1);
  });
});

describe('ERD의 기획 연결 (D13)', () => {
  useViewport(VIEWPORT);

  it('테이블 속성에 개수와 칩이 보이고, 눌러 갔다가 뒤로 오면 그 테이블이 열려 있다', async () => {
    seedErd([TABLE]);
    link('prd', FR_1, TABLE);
    link('screens', ids.detail, TABLE);
    const { screen, router } = await openDoc('erd', TABLE);
    const section = screen
      .getByRole('complementary', { name: '테이블 속성' })
      .getByRole('region', { name: '기획 연결' });
    await expect
      .element(section.getByText('FR · 화면 2곳에서 연결'))
      .toBeVisible();
    await section.getByRole('link', { name: SCREEN_CHIP }).click();
    await expect
      .element(screen.getByRole('complementary', { name: 'AL-02 공고 상세' }))
      .toBeVisible();

    router.history.back();
    await expect
      .element(section.getByRole('link', { name: FR_CHIP }))
      .toBeVisible();
  });

  it('연결을 읽지 못하면 테이블 속성에 실패를 보여 "연결 없음"과 구별된다', async () => {
    seedErd([TABLE]);
    devHub.contractsFail = true;
    const { screen } = await openDoc('erd', TABLE);
    await expect
      .element(
        screen
          .getByRole('complementary', { name: '테이블 속성' })
          .getByText(SOURCES_FAILED),
      )
      .toBeVisible();
  });

  it('기획 쪽에서 잇거나 풀면 다시 읽어 칩이 생긴다', async () => {
    seedErd([TABLE]);
    const { screen, router } = await openDoc('erd', TABLE);
    const panel = screen.getByRole('complementary', { name: '테이블 속성' });
    await expect.element(panel).toBeVisible();
    expect(chips(panel).query()).toBeNull();
    link('prd', FR_1, TABLE);
    await router.options.context.queryClient.invalidateQueries();
    await expect
      .element(chips(panel).getByRole('link', { name: FR_CHIP }))
      .toBeVisible();
  });
});
