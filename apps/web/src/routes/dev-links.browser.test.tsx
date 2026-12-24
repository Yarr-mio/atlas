import { linkItems, selectLinks } from '@polaris/doc-model';
import { ErrorCode } from '@polaris/schema';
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
  linkList,
  requirementPanel,
  stubPlanningHub,
} from '@/editors/links/testing/planning-hub-api';
import {
  devHub,
  assignTo,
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
const PRD_TABLE = `${BASE}/planning/prd`;
const PRD = `${PRD_TABLE}?anchor=${FR_1}`;
const DOC_TITLE = '공고 저장 API 명세';
const [OWNER, MEMBER] = MEMBERS_FAKE;
const UNSUPPORTED = {
  status: 400,
  body: {
    code: ErrorCode.DevLinkItemUnsupported,
    detail: '요구사항과 화면에만 달 수 있습니다.',
  },
};

let ids: HubIds;
let docs: DevHubDocs;
let calls: ApiCall[];

beforeEach(() => {
  ids = seedStores();
  docs = resetDevHub();
  calls = stubPlanningHub(OWNER_SHELL);
});

const docList = (scope: Locator) =>
  scope.getByRole('list', { name: '연결된 개발 문서' });

describe('FR 개발 담당 · 개발 문서 (C01-1 · CD-3)', () => {
  useViewport(VIEWPORT);

  it('담당 · 개발 문서는 표 행에 없고, `연결`을 눌러 연 패널에서만 보인다 (PRD-9)', async () => {
    devHub.assignees.set(FR_1, { id: OWNER.userId, name: OWNER.name });
    linkItems(store('prd'), devLink(FR_1, docs.todo));
    const { screen } = await renderAt(PRD_TABLE);
    const row = screen.getByRole('row', { name: /FR-01/ });
    await row.getByRole('button', { name: '연결', exact: true }).click();

    const panel = requirementPanel(screen);
    await expect
      .element(
        panel.getByRole('group', { name: '개발 담당' }).getByText(OWNER.name),
      )
      .toBeVisible();
    await expect.element(docList(panel).getByText('할 일')).toBeVisible();
    expect(row.getByText(OWNER.name).query()).toBeNull();
    expect(row.getByText(/할 일/).query()).toBeNull();
    expect(row.getByRole('list').query()).toBeNull();
  });

  it('패널 `변경`으로 팀원을 지정하고, `담당 해제`로 "담당 없음"이 된다', async () => {
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    const owner = panel.getByRole('group', { name: '개발 담당' });
    await expect.element(owner.getByText('담당 없음')).toBeVisible();

    await assignTo(owner, '개발 담당', MEMBER.name);
    await expect.element(owner.getByText(MEMBER.name)).toBeVisible();
    expect(calls.findLast((call) => call.method === HttpMethod.Put)).toEqual({
      method: HttpMethod.Put,
      path: `/workspaces/polaris/projects/ATLAS/dev-links/${DOC.prd}/items/${FR_1}/assignee`,
      body: { userId: MEMBER.userId },
    });

    await assignTo(owner, '개발 담당', '담당 해제');
    await expect.element(owner.getByText('담당 없음')).toBeVisible();
    await expect.poll(() => devHub.assignees.size).toBe(0);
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

  it('팀원을 불러오지 못하면 0명이 아니라 실패를 알리고 `다시 시도`로 읽는다', async () => {
    devHub.readsFail = true;
    const { screen } = await renderAt(PRD);
    await requirementPanel(screen)
      .getByRole('button', { name: '개발 담당 변경' })
      .click();
    const picker = page.getByRole('listbox', { name: '개발 담당 고르기' });
    await expect
      .element(picker.getByText('팀원을 불러오지 못했습니다.'))
      .toBeVisible();
    expect(picker.getByText(/^팀원 ·/).query()).toBeNull();
    devHub.readsFail = false;
    await picker.getByRole('button', { name: '다시 시도' }).click();
    await expect.element(picker.getByText('팀원 · 2')).toBeVisible();
  });

  it('팀원 찾기 칸의 Home · End는 글자 커서를 옮기고, 화살표는 팀원으로 간다', async () => {
    const { screen } = await renderAt(PRD);
    await requirementPanel(screen)
      .getByRole('button', { name: '개발 담당 변경' })
      .click();
    const picker = page.getByRole('listbox', { name: '개발 담당 고르기' });
    const search = picker.getByRole('textbox', { name: '팀원 찾기' });
    await search.fill('석');
    await userEvent.keyboard('{Home}민{End}');
    await expect.element(search).toHaveFocus();
    await expect.element(search).toHaveValue('민석');
    await userEvent.keyboard('{ArrowDown}');
    await expect
      .element(picker.getByRole('option', { name: /민석/ }))
      .toHaveFocus();
  });

  it('담당 저장이 거절되면 서버가 준 이유를 알리고 앞 담당으로 돌아간다', async () => {
    devHub.assignees.set(FR_1, { id: OWNER.userId, name: OWNER.name });
    devHub.rejection = UNSUPPORTED;
    const { screen } = await renderAt(PRD);
    const owner = requirementPanel(screen).getByRole('group', {
      name: '개발 담당',
    });
    await assignTo(owner, '개발 담당', MEMBER.name);
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(UNSUPPORTED.body.detail);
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
    await expect.element(linked.getByText('진행 중')).toBeVisible();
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

  it('이은 문서마다 패널에 상태가 보인다 (AC-CD-12)', async () => {
    for (const devDocId of [docs.todo, docs.done, docs.noStatus]) {
      linkItems(store('prd'), devLink(FR_1, devDocId));
    }
    const { screen } = await renderAt(PRD);
    const linked = docList(requirementPanel(screen));
    for (const [title, status] of [
      ['저장 버튼 중복 입력 방지', '할 일'],
      ['저장 테이블 설계', '완료'],
      ['저장 회의 메모', '상태 없음'],
    ] as const) {
      await expect
        .element(
          linked
            .getByRole('listitem')
            .filter({ hasText: title })
            .getByText(status, { exact: true }),
        )
        .toBeVisible();
    }
  });

  it('지운 개발 문서는 "대상 삭제됨"과 마지막 제목으로 보이고, 풀 수 있다', async () => {
    linkItems(store('prd'), devLink(FR_1, docs.done));
    trashDevDoc(docs.done);
    const { screen } = await renderAt(PRD);
    const linked = docList(requirementPanel(screen));
    await expect.element(linked.getByText('대상 삭제됨')).toBeVisible();
    await expect.element(linked.getByText('저장 테이블 설계')).toBeVisible();
    expect(linked.getByRole('link').query()).toBeNull();
    await linked.getByRole('button', { name: /연결 해제/ }).click();
    await expect.element(linked).not.toBeInTheDocument();
  });

  it('이름이 남지 않은 지운 문서는 "대상 삭제됨"만 보이고, 풀 수 있다', async () => {
    linkItems(store('prd'), devLink(FR_1, docs.done));
    trashDevDoc(docs.done, '');
    const { screen } = await renderAt(PRD);
    const row = docList(requirementPanel(screen)).getByRole('listitem');
    await expect
      .poll(() => row.query()?.textContent)
      .toBe('개발 문서대상 삭제됨');
    await row.getByRole('button', { name: '대상 삭제됨 연결 해제' }).click();
    await expect.element(row).not.toBeInTheDocument();
  });

  it('기획 항목과 개발 문서를 함께 이으면 대상 조회가 끝난 뒤에도 연결 목록에는 기획 항목만 있다', async () => {
    linkItems(store('prd'), {
      source: FR_1,
      targetDocument: DOC.policy,
      targetItem: ids.policyRow,
    });
    linkItems(store('prd'), devLink(FR_1, docs.inProgress));
    const { screen } = await renderAt(PRD);
    const panel = requirementPanel(screen);
    const planning = linkList(panel);
    await expect
      .element(planning.getByRole('link', { name: 'P-1 · 회원 보관' }))
      .toBeVisible();
    await expect
      .element(docList(panel).getByRole('link', { name: DOC_TITLE }))
      .toBeVisible();
    expect(planning.getByRole('listitem').elements()).toHaveLength(1);
    expect(panel.getByText('삭제된 항목').query()).toBeNull();
  });
});
