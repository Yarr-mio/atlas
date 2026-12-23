import {
  addPrdRow,
  linkItems,
  selectLinks,
  setPrdCell,
} from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DOC,
  FR_1,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import {
  linkList,
  requirementPanel,
  stubPlanningHub,
} from '@/editors/links/testing/planning-hub-api';
import { resetDevHub } from '@/editors/links/testing/planning-hub-dev';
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
const FR_2 = '00000000-0000-4000-8000-000000000002';
/** 정책 정의표에 없는 항목(지운 대상) */
const GONE = '00000000-0000-4000-8000-0000000000ff';

beforeEach(() => {
  seedStores();
  resetDevHub();
  stubPlanningHub(OWNER_SHELL);
  addPrdRow(store('prd'), 'functional', undefined, () => FR_2);
  setPrdCell(store('prd'), { rowId: FR_2, column: 'title' }, '공고 삭제');
  linkItems(store('prd'), {
    source: FR_1,
    targetDocument: DOC.policy,
    targetItem: GONE,
  });
});

describe('끊긴 연결의 `대상 바꾸기` (TR-5)', () => {
  useViewport(VIEWPORT);

  it('고르는 상자를 연 채 다른 요구사항을 고르면 상자가 닫혀, 앞 요구사항의 연결이 옮겨 가지 않는다', async () => {
    const { screen } = await renderAt(
      `/w/polaris/p/ATLAS/planning/prd?anchor=${FR_1}`,
    );
    const panel = requirementPanel(screen);
    await linkList(panel).getByRole('button', { name: '대상 바꾸기' }).click();
    const picker = panel.getByRole('region', { name: '대상 바꾸기' });
    await expect.element(picker).toBeVisible();
    await screen
      .getByRole('row', { name: /FR-02/ })
      .getByRole('button', { name: '연결', exact: true })
      .click();
    await expect.element(panel.getByText('FR-02 · 공고 삭제')).toBeVisible();
    await expect.element(picker).not.toBeInTheDocument();
    expect(selectLinks(store('prd'))).toMatchObject([
      { source: FR_1, targetItem: GONE },
    ]);
  });
});
