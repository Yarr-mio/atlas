import { linkItems, selectLinks } from '@polaris/doc-model';
import type { ContractKind, ContractReview } from '@polaris/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Locator, page } from 'vitest/browser';
import {
  FR_1,
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  linkList,
  requirementPanel,
  setLinkReviews,
  stubPlanningHub,
} from '@/editors/links/testing/planning-hub-api';
import {
  devHub,
  MEMBERS_FAKE,
  resetDevHub,
} from '@/editors/links/testing/planning-hub-dev';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';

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
const PRD = `${BASE}/planning/prd?anchor=${FR_1}`;
const NEW_HASH = 'new-hash';
const LINK_ID = '00000000-0000-4000-8000-0000000000dd';
const TABLE_LINK_ID = '00000000-0000-4000-8000-0000000000de';

const API = {
  documentId: '00000000-0000-4000-8000-0000000000c1',
  devDocId: '00000000-0000-4000-8000-0000000000c2',
  itemKey: '00000000-0000-4000-8000-0000000000c3',
  kind: 'endpoint',
  label: 'POST /saves',
} as const;
const TABLE = {
  documentId: '00000000-0000-4000-8000-0000000000d1',
  devDocId: '00000000-0000-4000-8000-0000000000d2',
  itemKey: '00000000-0000-4000-8000-0000000000d3',
  kind: 'erd_table',
  label: 'saved_posting',
} as const;
type Contract = typeof API | typeof TABLE;

const hashOf = ({ itemKey }: Contract) => `hash-${itemKey}`;

function contractDoc(contract: Contract, title: string, deleted = false) {
  const { documentId, devDocId, itemKey, kind, label } = contract;
  return {
    documentId,
    devDocId,
    title,
    owners: [...MEMBERS_FAKE],
    items: [{ itemKey, kind, label, deleted, contentHash: hashOf(contract) }],
  };
}

const target = (source: string, contract: Contract) => ({
  source,
  targetDocument: contract.documentId,
  targetItem: contract.itemKey,
});

const changed = (
  itemKey: string,
  contract: Contract,
  linkId = LINK_ID,
): ContractReview => ({
  linkIds: [linkId],
  itemKey,
  reason: 'contract_changed',
  changed: contract,
  contentHash: NEW_HASH,
});

let ids: HubIds;
let calls: ApiCall[];

beforeEach(() => {
  ids = seedStores();
  resetDevHub();
  devHub.contracts = [contractDoc(API, 'API 명세'), contractDoc(TABLE, 'ERD')];
  calls = stubPlanningHub(OWNER_SHELL);
});

const contractList = (scope: Locator) =>
  scope.getByRole('list', { name: '연결된 API · 테이블' });

const rowBadges = (screen: Locator) =>
  screen
    .getByRole('row', { name: /FR-01/ })
    .getByRole('list', { name: '바뀐 API · 테이블' });

const kindOption: Readonly<Record<ContractKind, string>> = {
  endpoint: 'API 엔드포인트',
  erd_table: 'ERD 테이블',
};

describe('FR의 API · 테이블 연결 (C01-1 · CD-8 · CD-9)', () => {
  useViewport(VIEWPORT);

  it('유형을 골라 엔드포인트 · 테이블을 여러 개 잇고, 고를 때 본 해시를 함께 적는다', async () => {
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    for (const contract of [API, TABLE]) {
      await panel.getByRole('button', { name: '연결 추가' }).click();
      await panel.getByRole('combobox', { name: '유형' }).click();
      await page
        .getByRole('option', { name: kindOption[contract.kind] })
        .click();
      await panel
        .getByRole('list', { name: '연결 후보' })
        .getByRole('button', { name: new RegExp(contract.label) })
        .click();
    }
    const linked = contractList(panel);
    await expect
      .element(linked.getByRole('link', { name: API.label }))
      .toHaveAttribute(
        'href',
        `${BASE}/docs/${API.devDocId}?heading=${encodeURIComponent(API.label).replaceAll('%20', '+')}`,
      );
    await expect
      .element(linked.getByText('API 명세 · 담당 민석, 지은'))
      .toBeVisible();
    await expect
      .element(linked.getByRole('link', { name: TABLE.label }))
      .toBeVisible();
    expect(selectLinks(store('prd'))).toMatchObject([
      { ...target(FR_1, API), acknowledgedHash: hashOf(API) },
      { ...target(FR_1, TABLE), acknowledgedHash: hashOf(TABLE) },
    ]);
    expect(linkList(panel).query()).toBeNull();
    for (const absent of ['삭제된 항목', '연결된 항목이 없습니다']) {
      expect(panel.getByText(absent).query()).toBeNull();
    }
  });

  it('"전체"로 이름을 찾으면 엔드포인트가 나오고, 이미 이은 것은 빠진다', async () => {
    linkItems(store('prd'), target(FR_1, TABLE));
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    await panel.getByRole('button', { name: '연결 추가' }).click();
    const search = panel.getByRole('textbox', { name: '이름이나 코드 검색' });
    const candidates = panel.getByRole('list', { name: '연결 후보' });
    await search.fill('SAVES');
    await expect
      .element(candidates.getByRole('button', { name: /POST \/saves/ }))
      .toBeVisible();
    await search.fill(TABLE.label);
    await expect
      .element(candidates.getByRole('button', { name: /saved_posting/ }))
      .not.toBeInTheDocument();
  });

  it('바뀐 API와 테이블을 모두 확인하면 FR 행의 배지가 묶음째 사라진다 (CD-9)', async () => {
    linkItems(store('prd'), target(FR_1, API));
    linkItems(store('prd'), target(FR_1, TABLE));
    setLinkReviews([changed(FR_1, API), changed(FR_1, TABLE, TABLE_LINK_ID)]);
    const { screen } = await renderAt(PRD);
    const badges = rowBadges(screen.locator);
    await expect
      .poll(() =>
        badges
          .getByRole('listitem')
          .elements()
          .map((badge) => badge.textContent),
      )
      .toEqual(['API가 바뀜', '테이블이 바뀜']);

    const linked = contractList(requirementPanel(screen));
    for (const { label } of [API, TABLE]) {
      await linked
        .getByRole('button', { name: `${label} 바뀜 확인함` })
        .click();
    }
    await expect.element(badges).not.toBeInTheDocument();
  });

  it('바뀌면 그 칩과 FR 행에 배지가 뜨고 `확인함`으로 사라진다 (AC-CD-19)', async () => {
    linkItems(store('prd'), target(FR_1, API));
    linkItems(store('prd'), target(FR_1, TABLE));
    setLinkReviews([changed(FR_1, API)]);
    const { screen } = await renderAt(PRD);
    const linked = contractList(requirementPanel(screen));
    await expect.element(linked.getByText('API가 바뀜')).toBeVisible();
    expect(linked.getByText('테이블이 바뀜').query()).toBeNull();
    await expect
      .element(rowBadges(screen.locator).getByText('API가 바뀜'))
      .toBeVisible();

    await linked
      .getByRole('button', { name: `${API.label} 바뀜 확인함` })
      .click();
    await expect
      .element(linked.getByText('API가 바뀜'))
      .not.toBeInTheDocument();
    await expect.element(rowBadges(screen.locator)).not.toBeInTheDocument();
    expect(
      calls.findLast(({ path }) => path.endsWith('/link-reviews/acknowledge'))
        ?.body,
    ).toEqual({
      reason: 'contract_changed',
      linkIds: [LINK_ID],
      contentHash: NEW_HASH,
    });
    await expect
      .element(linked.getByRole('link', { name: API.label }))
      .toBeVisible();
  });

  it('지운 테이블은 "대상 삭제됨"과 마지막 이름으로 보이고 풀 수 있다', async () => {
    devHub.contracts = [contractDoc(TABLE, 'ERD', true)];
    linkItems(store('prd'), target(FR_1, TABLE));
    const { screen } = await renderAt(PRD);
    const linked = contractList(requirementPanel(screen));
    await expect.element(linked.getByText('대상 삭제됨')).toBeVisible();
    await expect.element(linked.getByText(TABLE.label)).toBeVisible();
    expect(linked.getByRole('link').query()).toBeNull();
    await linked.getByRole('button', { name: /연결 해제/ }).click();
    await expect.element(linked).not.toBeInTheDocument();
    expect(selectLinks(store('prd'))).toEqual([]);
  });
});

describe('화면 개발 절의 API · 테이블 연결 (C05-1 · CD-8)', () => {
  useViewport(VIEWPORT);

  it('`API · 테이블 연결`로 잇고 배지가 보이며, 관련 요구사항 · 정책에는 섞이지 않는다', async () => {
    setLinkReviews([changed(ids.detail, TABLE)]);
    const { screen } = await renderAt(
      `${BASE}/planning/screens?view=canvas&anchor=${ids.detail}`,
    );
    const frame = screen.getByRole('complementary', {
      name: 'AL-02 공고 상세',
    });
    const section = frame.getByRole('region', { name: '개발', exact: true });
    await expect.element(section.getByText('담당 0 · 문서 0')).toBeVisible();
    await section.getByRole('button', { name: 'API · 테이블 연결' }).click();
    await section.getByRole('combobox', { name: '유형' }).click();
    await page.getByRole('option', { name: kindOption.erd_table }).click();
    await section.getByRole('button', { name: /saved_posting/ }).click();

    await expect
      .element(section.getByText('담당 0 · 문서 0 · API · 테이블 1'))
      .toBeVisible();
    await expect
      .element(contractList(section).getByText('테이블이 바뀜'))
      .toBeVisible();
    expect(frame.getByText('삭제된 항목').query()).toBeNull();
    expect(selectLinks(store('screens'))).toMatchObject([
      { ...target(ids.detail, TABLE), acknowledgedHash: hashOf(TABLE) },
    ]);
  });
});
