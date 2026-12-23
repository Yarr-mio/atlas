import { linkItems, selectLinks } from '@polaris/doc-model';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import {
  DOC,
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
  MEMBERS_FAKE,
  resetDevHub,
  trashDevDoc,
} from '@/editors/links/testing/planning-hub-dev';
import { UNDO_KEYS } from '@/shared/testing/keys';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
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
const PRD = `${BASE}/planning/prd?anchor=${FR_1}`;
const DOC_TITLE = '공고 저장 API 명세';
const [OWNER, MEMBER] = MEMBERS_FAKE;
const SERVER_ERROR = 500;

let ids: HubIds;
let docs: DevHubDocs;
let calls: ApiCall[];

beforeEach(() => {
  ids = seedStores();
  docs = resetDevHub();
  calls = stubPlanningHub(OWNER_SHELL);
});

/** PRD 표에서 FR-01 행의 개발 칸 */
const rowDev = (screen: Locator) =>
  screen
    .getByRole('row', { name: /FR-01/ })
    .getByRole('group', { name: '개발', exact: true });

const docList = (scope: Locator) =>
  scope.getByRole('list', { name: '연결된 개발 문서' });

const framePanel = (screen: Locator) =>
  screen.getByRole('complementary', { name: 'AL-02 공고 상세' });

const devSection = (screen: Locator) =>
  framePanel(screen).getByRole('region', { name: '개발', exact: true });

const chipTexts = (scope: Locator) =>
  scope
    .getByRole('list', { name: '개발 문서 상태' })
    .getByRole('listitem')
    .elements()
    .map((chip) => chip.textContent);

async function assignTo(scope: Locator, label: string, name: string) {
  await scope.getByRole('button', { name: `${label} 변경` }).click();
  await page.getByRole('option', { name: new RegExp(name) }).click();
}

/** 화면 설계 캔버스에서 그 항목을 골라 연다 */
const openCanvas = (itemKey: string) =>
  renderAt(`${BASE}/planning/screens?view=canvas&anchor=${itemKey}`);

describe('FR 개발 담당 · 개발 문서 (C01-1 · CD-3)', () => {
  useViewport(VIEWPORT);

  it('패널 `변경`으로 팀원을 지정하면 표 행에도 보이고, `담당 해제`로 "담당 없음"이 된다', async () => {
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    const owner = panel.getByRole('group', { name: '개발 담당' });
    await expect.element(owner.getByText('담당 없음')).toBeVisible();
    await expect
      .element(rowDev(screen.locator).getByText('개발 문서 없음'))
      .toBeVisible();

    await assignTo(owner, '개발 담당', MEMBER.name);
    await expect.element(owner.getByText(MEMBER.name)).toBeVisible();
    await expect
      .element(rowDev(screen.locator).getByText(MEMBER.name))
      .toBeVisible();
    expect(calls.findLast((call) => call.method === HttpMethod.Put)).toEqual({
      method: HttpMethod.Put,
      path: `/workspaces/polaris/projects/ATLAS/dev-links/${DOC.prd}/items/${FR_1}/assignee`,
      body: { userId: MEMBER.userId },
    });

    await assignTo(owner, '개발 담당', '담당 해제');
    await expect
      .element(rowDev(screen.locator).getByText('담당 없음'))
      .toBeVisible();
    expect(devHub.assignees.size).toBe(0);
  });

  it('팀원 찾기로 이름을 거르고, 지금 담당에 표시가 있다', async () => {
    devHub.assignees.set(FR_1, { id: OWNER.userId, name: OWNER.name });
    const { screen } = await renderAt(PRD);
    await requirementPanel(screen)
      .getByRole('button', { name: '개발 담당 변경' })
      .click();
    await expect
      .element(page.getByRole('option', { name: /민석/ }))
      .toHaveAttribute('aria-selected', 'true');
    const search = page.getByRole('textbox', { name: '팀원 찾기' });
    await expect.element(search).toHaveFocus();
    await search.fill('지');
    await expect.element(page.getByText('팀원 · 1')).toBeVisible();
    await expect
      .element(page.getByRole('option', { name: /민석/ }))
      .not.toBeInTheDocument();
  });

  it('담당 저장이 실패하면 알리고 앞 담당으로 돌아간다', async () => {
    devHub.assignees.set(FR_1, { id: OWNER.userId, name: OWNER.name });
    devHub.assignStatus = SERVER_ERROR;
    const { screen } = await renderAt(PRD);
    const owner = requirementPanel(screen).getByRole('group', {
      name: '개발 담당',
    });
    await assignTo(owner, '개발 담당', MEMBER.name);
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('개발 담당을 바꾸지 못했습니다');
    await expect.element(owner.getByText(OWNER.name)).toBeVisible();
  });

  it('`연결 추가`의 개발 문서로 잇고, ×로 풀고, ⌘Z로 되돌린다', async () => {
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    await panel.getByRole('button', { name: '연결 추가' }).click();
    await panel.getByRole('combobox', { name: '유형' }).click();
    await page.getByRole('option', { name: '개발 문서' }).click();
    await panel
      .getByRole('textbox', { name: '이름이나 코드 검색' })
      .fill('api');
    await panel
      .getByRole('list', { name: '연결 후보' })
      .getByRole('button', { name: new RegExp(DOC_TITLE) })
      .click();

    const linked = docList(panel);
    await expect
      .element(linked.getByRole('link', { name: DOC_TITLE }))
      .toHaveAttribute('href', `${BASE}/docs/${docs.inProgress}`);
    await expect
      .element(linked.getByText('feat-save/Plan/2026-12-22-inProgress'))
      .toBeVisible();
    await expect
      .element(rowDev(screen.locator).getByText('진행 중 1'))
      .toBeVisible();
    expect(selectLinks(store('prd'))).toMatchObject([
      devLink(FR_1, docs.inProgress),
    ]);
    for (const absent of ['삭제된 항목', '연결된 항목이 없습니다']) {
      expect(panel.getByText(absent).query()).toBeNull();
    }

    await linked
      .getByRole('button', { name: `${DOC_TITLE} 연결 해제` })
      .click();
    await expect.element(linked).not.toBeInTheDocument();
    expect(selectLinks(store('prd'))).toEqual([]);

    await userEvent.keyboard(UNDO_KEYS);
    await expect
      .element(linked.getByRole('link', { name: DOC_TITLE }))
      .toBeVisible();
  });

  it('"전체"로 찾으면 기획 항목과 개발 문서가 함께 나온다', async () => {
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    await panel.getByRole('button', { name: '연결 추가' }).click();
    await panel
      .getByRole('textbox', { name: '이름이나 코드 검색' })
      .fill('저장');
    const candidates = panel.getByRole('list', { name: '연결 후보' });
    await expect
      .element(candidates.getByRole('button', { name: /화면 요소/ }))
      .toBeVisible();
    await expect
      .element(candidates.getByRole('button', { name: new RegExp(DOC_TITLE) }))
      .toBeVisible();
  });

  it('검색어를 이어 치는 동안에는 후보를 다시 묻지 않는다 (이슈 208)', async () => {
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    await panel.getByRole('button', { name: '연결 추가' }).click();
    await panel.getByRole('textbox', { name: '이름이나 코드 검색' }).click();
    await userEvent.keyboard('AL-02');
    await expect
      .element(
        panel
          .getByRole('list', { name: '연결 후보' })
          .getByRole('button', { name: /공고 상세/ }),
      )
      .toBeVisible();
    const searched = () =>
      calls
        .map(({ path }) => /link-targets\?q=(.*)$/.exec(path)?.[1])
        .filter((q) => q !== undefined);
    await expect.poll(() => searched().at(-1)).toBe('AL-02');
    expect(searched().length).toBeLessThan('AL-02'.length);
  });

  it('이은 문서 상태를 세어 할 일 1 · 완료 1 · 상태 없음 1 칩으로 보인다 (AC-CD-12)', async () => {
    for (const devDocId of [docs.todo, docs.done, docs.noStatus]) {
      linkItems(store('prd'), devLink(FR_1, devDocId));
    }
    const { screen } = await renderAt(PRD);
    await expect
      .poll(() => chipTexts(rowDev(screen.locator)))
      .toEqual(['할 일 1', '완료 1', '상태 없음 1']);
  });

  it('지운 개발 문서는 "대상 삭제됨"과 마지막 제목으로 보이고, 풀 수 있다', async () => {
    linkItems(store('prd'), devLink(FR_1, docs.done));
    trashDevDoc(docs.done);
    const { screen } = await renderAt(PRD);
    const linked = docList(requirementPanel(screen));
    await expect.element(linked.getByText('대상 삭제됨')).toBeVisible();
    await expect.element(linked.getByText('저장 테이블 설계')).toBeVisible();
    expect(linked.getByRole('link').query()).toBeNull();
    await expect
      .poll(() => chipTexts(rowDev(screen.locator)))
      .toEqual(['대상 삭제됨 1']);
    await linked.getByRole('button', { name: /연결 해제/ }).click();
    await expect
      .element(rowDev(screen.locator).getByText('개발 문서 없음'))
      .toBeVisible();
  });
});

describe('화면 개발 절 (C05-1 · CD-4) · 스토리보드 개발 줄 (C06)', () => {
  useViewport(VIEWPORT);

  it('프레임 패널에서 담당 · 개발 문서를 달면 스토리보드 카드에 보인다', async () => {
    const { screen } = await openCanvas(ids.detail);
    const section = devSection(screen.locator);
    await expect.element(section.getByText('담당 0 · 문서 0')).toBeVisible();
    expect(section.getByRole('button', { name: /API/ }).query()).toBeNull();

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
