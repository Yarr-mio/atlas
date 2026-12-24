import { addPrdRow, setPrdCell } from '@polaris/doc-model';
import { ErrorCode } from '@polaris/schema';
import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Locator, page } from 'vitest/browser';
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
  assignTo,
  devHub,
  holdAssigns,
  MEMBERS_FAKE,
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
const FR_2 = '00000000-0000-4000-8000-000000000002';
const FR_3 = '00000000-0000-4000-8000-000000000003';
const [OWNER, MEMBER] = MEMBERS_FAKE;
const LABEL = '개발 담당';
const REJECTED = {
  status: 400,
  body: {
    code: ErrorCode.DevDocAssigneeNotMember,
    detail: '팀원만 담당으로 지정할 수 있습니다.',
  },
};

let ids: HubIds;

beforeEach(() => {
  ids = seedStores();
  resetDevHub();
  stubPlanningHub(OWNER_SHELL);
  for (const [rowId, title] of [
    [FR_2, '공고 삭제'],
    [FR_3, '공고 공유'],
  ] as const) {
    addPrdRow(store('prd'), 'functional', undefined, () => rowId);
    setPrdCell(store('prd'), { rowId, column: 'title' }, title);
  }
});

afterEach(() => onlineManager.setOnline(true));

const openPrd = () => renderAt(`${BASE}/planning/prd?anchor=${FR_1}`);

/** PRD 표에서 그 요구사항을 골라 패널을 바꾼다 */
async function choose(screen: Locator, code: string) {
  await screen
    .getByRole('row', { name: new RegExp(code) })
    .getByRole('button', { name: '연결', exact: true })
    .click();
  await expect
    .element(requirementPanel(screen).getByText(new RegExp(`^${code} · `)))
    .toBeVisible();
}

/** 서버에 저장된 담당 이름 */
const saved = () =>
  Object.fromEntries(
    [...devHub.assignees].map(([itemKey, { name }]) => [itemKey, name]),
  );

describe('개발 담당 저장이 밀릴 때 (CD-3)', () => {
  useViewport(VIEWPORT);

  it('응답이 늦는 사이 다른 요구사항을 골라도 저장은 지정한 요구사항에 간다', async () => {
    const release = holdAssigns();
    const { screen } = await openPrd();
    const panel = requirementPanel(screen);
    await assignTo(panel, LABEL, MEMBER.name);
    await choose(screen.locator, 'FR-02');
    await assignTo(panel, LABEL, OWNER.name);
    await choose(screen.locator, 'FR-03');
    release();
    await expect
      .poll(saved)
      .toEqual({ [FR_1]: MEMBER.name, [FR_2]: OWNER.name });
    await expect.element(panel.getByText('담당 없음')).toBeVisible();
  });

  it('연결이 끊긴 동안 지정하고 다른 요구사항을 골라도 다시 연결되면 지정한 요구사항에 저장된다', async () => {
    const { screen } = await openPrd();
    const panel = requirementPanel(screen);
    await panel.getByRole('button', { name: `${LABEL} 변경` }).click();
    await expect
      .element(page.getByRole('option', { name: new RegExp(MEMBER.name) }))
      .toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole('option', { name: new RegExp(MEMBER.name) }).click();
    await choose(screen.locator, 'FR-02');
    onlineManager.setOnline(true);
    await expect.poll(saved).toEqual({ [FR_1]: MEMBER.name });
  });

  it('저장이 밀린 동안 목록을 다시 읽어도 고른 담당이 옛 값으로 돌아가지 않는다', async () => {
    const release = holdAssigns();
    const { screen, router } = await openPrd();
    const panel = requirementPanel(screen);
    await assignTo(panel, LABEL, MEMBER.name);
    await choose(screen.locator, 'FR-02');
    await assignTo(panel, LABEL, OWNER.name);
    devHub.assignees.set(FR_3, { id: MEMBER.userId, name: MEMBER.name });
    await router.options.context.queryClient.invalidateQueries();
    await choose(screen.locator, 'FR-03');
    await expect.element(panel.getByText(MEMBER.name)).toBeVisible();
    await choose(screen.locator, 'FR-01');
    await expect.element(panel.getByText(MEMBER.name)).toBeVisible();
    await choose(screen.locator, 'FR-02');
    await expect.element(panel.getByText(OWNER.name)).toBeVisible();
    release();
    await expect.poll(saved).toEqual({
      [FR_1]: MEMBER.name,
      [FR_2]: OWNER.name,
      [FR_3]: MEMBER.name,
    });
    await expect.element(panel.getByText(OWNER.name)).toBeVisible();
  });

  it('앞 요구사항의 저장이 거절되면 뒤 저장이 되어도 이유가 보인다', async () => {
    const release = holdAssigns([REJECTED]);
    const { screen } = await openPrd();
    const panel = requirementPanel(screen);
    await assignTo(panel, LABEL, MEMBER.name);
    await choose(screen.locator, 'FR-02');
    await assignTo(panel, LABEL, OWNER.name);
    release();
    await expect.poll(saved).toEqual({ [FR_2]: OWNER.name });
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(REJECTED.body.detail);
  });

  it('거절되기 전에 요구사항 패널을 닫아도 이유가 보인다', async () => {
    const release = holdAssigns([REJECTED]);
    const { screen } = await openPrd();
    const panel = requirementPanel(screen);
    await assignTo(panel, LABEL, MEMBER.name);
    await panel.getByRole('button', { name: '패널 닫기' }).click();
    await expect.element(panel).not.toBeInTheDocument();
    release();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(REJECTED.body.detail);
  });

  it('거절되기 전에 프레임 패널을 닫고 스토리보드로 가도 이유가 보인다', async () => {
    const release = holdAssigns([REJECTED]);
    const { screen } = await renderAt(
      `${BASE}/planning/screens?view=canvas&anchor=${ids.detail}`,
    );
    const panel = screen.getByRole('complementary', {
      name: 'AL-02 공고 상세',
    });
    await assignTo(panel, '담당', MEMBER.name);
    await panel.getByRole('button', { name: '패널 닫기' }).click();
    await screen.getByRole('tab', { name: '스토리보드' }).click();
    await expect
      .element(screen.getByRole('article', { name: '공고 상세' }))
      .toBeVisible();
    release();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(REJECTED.body.detail);
  });
});
