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
  setLinkReviews,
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

describe('스토리보드가 다른 문서에서 들어온 연결도 셈 (SB-3 · SB-6 · W08 결정 3)', () => {
  useViewport(VIEWPORT);

  it('PRD FR에서 화면 요소로 단 연결이 그 화면 카드 FR 칩 · FR 필터 개수 · `＋ 기능 연결`의 "다른 문서에서 연결됨"에 보인다', async () => {
    const prd = await renderAt(`${BASE}/prd?anchor=${FR_1}`);
    const frPanel = requirementPanel(prd.screen);
    await addLink(frPanel, '저장', /화면 요소/);
    await expect
      .element(linkList(frPanel).getByRole('link', { name: '저장' }))
      .toBeVisible();

    const { screen } = await renderAt(`${BASE}/screens`);
    const detail = screen.getByRole('article', { name: '공고 상세' });
    await expect
      .element(
        detail
          .getByRole('list', { name: '연결된 기능 · 요구사항' })
          .getByRole('link', { name: 'FR-01 · 공고 저장' }),
      )
      .toBeVisible();

    await screen.getByRole('combobox', { name: '기능 · 요구사항' }).click();
    await screen
      .getByRole('option', { name: 'FR-01 · 공고 저장 · 1개 화면' })
      .click();
    await expect
      .element(screen.getByRole('article', { name: '공고 목록' }))
      .not.toBeInTheDocument();

    await detail.getByRole('button', { name: '기능 연결' }).click();
    const picker = screen.getByRole('dialog', { name: '공고 상세 기능 연결' });
    await expect
      .element(
        picker
          .getByRole('list', { name: '다른 문서에서 연결됨' })
          .getByText('FR-01 · 공고 저장'),
      )
      .toBeVisible();
    await expect
      .element(picker.getByRole('checkbox', { name: 'FR-01 · 공고 저장' }))
      .not.toBeChecked();
  });
});

describe('화면 패널 "바뀜" 배지 (TR-7 ② · W08-04와 맞물림)', () => {
  useViewport(VIEWPORT);

  it('CSV로 덮어쓴 정책 행과 이어진 화면 패널에 "바뀜"이 뜨고 `확인함`으로 지운다', async () => {
    linkItems(store('screens'), {
      source: ids.detail,
      targetDocument: DOC.policy,
      targetItem: ids.policyRow,
    });
    setLinkReviews([
      {
        linkIds: [crypto.randomUUID()],
        itemKey: ids.detail,
        reason: 'csv_overwrite',
        changed: {
          documentId: DOC.policy,
          itemKey: ids.policyRow,
          documentKind: 'policy',
          kind: 'policy_row',
          label: '회원 보관',
          code: 'P-1',
          deleted: false,
        },
      },
    ]);
    const { screen } = await renderAt(
      `${BASE}/screens?view=canvas&anchor=${ids.detail}`,
    );
    const related = screen
      .getByRole('complementary', { name: 'AL-02 공고 상세' })
      .getByRole('region', { name: '관련 요구사항 · 정책' });
    const changed = related.getByRole('list', { name: '바뀐 연결' });
    await expect.element(changed.getByText('바뀜')).toBeVisible();
    await changed
      .getByRole('button', { name: 'P-1 · 회원 보관 바뀜 확인함' })
      .click();
    await expect.element(changed).not.toBeInTheDocument();
  });
});
