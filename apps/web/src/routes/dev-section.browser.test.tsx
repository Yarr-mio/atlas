import { linkItems, selectLinks } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locator } from 'vitest/browser';
import {
  type HubIds,
  seedStores,
  store,
} from '@/editors/links/testing/planning-hub';
import { stubPlanningHub } from '@/editors/links/testing/planning-hub-api';
import {
  assignTo,
  type DevHubDocs,
  devLink,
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
const DOC_TITLE = '공고 저장 API 명세';
const [, MEMBER] = MEMBERS_FAKE;

let ids: HubIds;
let docs: DevHubDocs;

beforeEach(() => {
  ids = seedStores();
  docs = resetDevHub();
  stubPlanningHub(OWNER_SHELL);
});

const framePanel = (screen: Locator) =>
  screen.getByRole('complementary', { name: 'AL-02 공고 상세' });

const devSection = (screen: Locator) =>
  framePanel(screen).getByRole('region', { name: '개발', exact: true });

/** 화면 설계 캔버스에서 그 항목을 골라 연다 */
const openCanvas = (itemKey: string) =>
  renderAt(`${BASE}/planning/screens?view=canvas&anchor=${itemKey}`);

describe('화면 개발 절 (C05-1 · CD-4) · 스토리보드 개발 줄 (C06)', () => {
  useViewport(VIEWPORT);

  it('프레임 패널에서 담당 · 개발 문서를 달면 스토리보드 카드에 보인다', async () => {
    const { screen } = await openCanvas(ids.detail);
    const section = devSection(screen.locator);
    await expect.element(section.getByText('담당 0 · 문서 0')).toBeVisible();

    await assignTo(section, '담당', MEMBER.name);
    await section.getByRole('button', { name: '개발 문서 연결' }).click();
    expect(section.getByRole('combobox').query()).toBeNull();
    await section.getByRole('button', { name: new RegExp(DOC_TITLE) }).click();
    await expect.element(section.getByText('담당 1 · 문서 1')).toBeVisible();
    expect(selectLinks(store('screens'))).toMatchObject([
      devLink(ids.detail, docs.inProgress),
    ]);

    await screen.getByRole('tab', { name: '스토리보드' }).click();
    const card = screen
      .getByRole('article', { name: '공고 상세' })
      .getByRole('group', { name: '개발' });
    await expect.element(card.getByText(MEMBER.name)).toBeVisible();
    await expect.element(card.getByText('진행 중 1')).toBeVisible();
    await expect
      .element(
        screen
          .getByRole('article', { name: '공고 목록' })
          .getByText('담당 없음 · 개발 문서 없음'),
      )
      .toBeVisible();
  });

  it('이은 문서 상태를 세어 스토리보드 카드에 할 일 1 · 완료 1 · 상태 없음 1 칩으로 보인다 (AC-CD-12)', async () => {
    for (const devDocId of [docs.todo, docs.done, docs.noStatus]) {
      linkItems(store('screens'), devLink(ids.detail, devDocId));
    }
    const { screen } = await renderAt(`${BASE}/planning/screens`);
    const chips = screen
      .getByRole('article', { name: '공고 상세' })
      .getByRole('list', { name: '개발 문서 상태' })
      .getByRole('listitem');
    await expect
      .poll(() => chips.elements().map((chip) => chip.textContent))
      .toEqual(['할 일 1', '완료 1', '상태 없음 1']);
  });

  it('요소를 고르면 개발 절이 없다', async () => {
    const { screen } = await openCanvas(ids.save);
    const panel = screen.getByRole('complementary', { name: '저장' });
    await expect
      .element(panel.getByRole('region', { name: '관련 요구사항 · 정책' }))
      .toBeVisible();
    expect(
      panel.getByRole('region', { name: '개발', exact: true }).query(),
    ).toBeNull();
  });
});
