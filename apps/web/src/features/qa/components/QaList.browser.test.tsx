import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderQaList } from '@/features/qa/testing/render-qa-list';
import {
  QA_LIST_HANEUL,
  QA_LIST_KEY,
  QA_LIST_SEOYEON,
  QA_LIST_TEAM_NAME,
  QA_LIST_WS,
  qaListCase,
  stubQaList,
} from '@/features/qa/testing/qa-list-stub';
import { useViewport } from '@/shared/testing/viewport';

const PAGE = {
  ws: QA_LIST_WS,
  projectKey: QA_LIST_KEY,
  teamName: QA_LIST_TEAM_NAME,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('L01 QA 건 목록', () => {
  useViewport({ width: 1280, height: 800 });

  it('준비 건이 없어도 진행 중인 건을 처음부터 보인다', async () => {
    const active = [
      qaListCase(5, '진행 건', 'in_progress', QA_LIST_HANEUL),
      qaListCase(4, '1차 건', 'first_test', QA_LIST_HANEUL),
      qaListCase(3, '2차 건', 'second_test', QA_LIST_HANEUL),
      qaListCase(2, '확인 건', 'awaiting_confirmation', QA_LIST_HANEUL),
    ];
    stubQaList({
      items: [...active, qaListCase(1, '끝난 건', 'done', QA_LIST_SEOYEON)],
    });
    const { screen } = await renderQaList(PAGE);
    const table = screen.getByRole('table', { name: 'QA 건' });
    for (const { name } of active) {
      await expect.element(table.getByText(name)).toBeVisible();
    }
    await expect.element(table.getByText('끝난 건')).not.toBeInTheDocument();
  });

  it('상태 필터는 미완료가 기본이고 단계 순서로 고른다', async () => {
    stubQaList({ items: [] });
    const { screen } = await renderQaList(PAGE);
    const status = screen.getByRole('combobox', { name: '상태' });
    await expect.element(status).toHaveTextContent('상태: 미완료');
    await status.click();
    await expect
      .element(screen.getByRole('option', { name: '상태: 전체' }))
      .toBeVisible();
    expect(
      screen
        .getByRole('option')
        .elements()
        .map((option) => option.textContent),
    ).toEqual([
      '상태: 미완료',
      '상태: 전체',
      '상태: 준비',
      '상태: 진행 중',
      '상태: 1차 테스트',
      '상태: 2차 테스트',
      '상태: 확인 대기',
      '상태: 완료',
    ]);
  });

  it('목록 칸을 보이고 고른 상태만 남긴다', async () => {
    stubQaList({
      items: [
        {
          ...qaListCase(2, '로그인 흐름', 'preparing', QA_LIST_HANEUL),
          openBugCount: 7,
        },
        qaListCase(4, '진행 건', 'in_progress', QA_LIST_HANEUL),
      ],
    });
    const { screen } = await renderQaList(PAGE);
    await expect
      .element(screen.getByRole('heading', { name: 'QA 건' }))
      .toBeVisible();
    const table = screen.getByRole('table', { name: 'QA 건' });
    await expect.element(table.getByText('키')).toBeVisible();
    await expect.element(table.getByText('제목')).toBeVisible();
    await expect.element(table.getByText('TC')).toBeVisible();
    await expect.element(table.getByText('열린 버그')).toBeVisible();
    await expect.element(table.getByText('QA-2')).toBeVisible();
    await expect.element(table.getByText('로그인 흐름')).toBeVisible();
    await expect
      .element(table.getByRole('cell', { name: '7', exact: true }))
      .toBeVisible();
    await expect.element(table.getByText('준비')).toBeVisible();
    await expect.element(table.getByText('12/10').first()).toBeVisible();

    await screen.getByRole('combobox', { name: '상태' }).click();
    await screen.getByRole('option', { name: '상태: 진행 중' }).click();
    await expect.element(table.getByText('진행 건')).toBeVisible();
    await expect
      .element(table.getByText('로그인 흐름'))
      .not.toBeInTheDocument();
  });

  it('상태와 담당자로 거르고, 결과가 없으면 안내한다', async () => {
    stubQaList({
      items: [
        qaListCase(2, '로그인 흐름', 'preparing', QA_LIST_HANEUL),
        qaListCase(1, '끝난 건', 'done', QA_LIST_SEOYEON),
      ],
    });
    const { screen } = await renderQaList(PAGE);
    await expect
      .element(screen.getByRole('table', { name: 'QA 건' }))
      .toBeVisible();

    await screen.getByRole('combobox', { name: '상태' }).click();
    await screen.getByRole('option', { name: '상태: 전체' }).click();
    await expect.element(screen.getByText('로그인 흐름')).toBeVisible();
    await expect.element(screen.getByText('끝난 건')).toBeVisible();

    await screen.getByRole('combobox', { name: '상태' }).click();
    await screen.getByRole('option', { name: '상태: 완료' }).click();
    await expect.element(screen.getByText('끝난 건')).toBeVisible();
    await expect
      .element(screen.getByText('로그인 흐름'))
      .not.toBeInTheDocument();

    await screen.getByRole('combobox', { name: '담당' }).click();
    await screen.getByRole('option', { name: '담당: 하늘' }).click();
    await expect
      .element(screen.getByText('조건에 맞는 QA 건이 없습니다'))
      .toBeVisible();
  });

  it('건이 없으면 빈 목록 안내를 보인다', async () => {
    stubQaList({ items: [] });
    const { screen } = await renderQaList(PAGE);
    await expect.element(screen.getByText('QA 건이 없습니다')).toBeVisible();
  });

  it('목록을 받는 동안 로딩을 보인다', async () => {
    stubQaList({ delayList: true });
    const { screen } = await renderQaList(PAGE);
    await expect
      .element(screen.getByLabelText('QA 건을 불러오는 중'))
      .toBeVisible();
  });

  it('목록 오류는 서버 문구를 보인다', async () => {
    stubQaList({ listStatus: 500, listDetail: '목록을 읽지 못했습니다.' });
    const { screen } = await renderQaList(PAGE);
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('목록을 읽지 못했습니다.');
  });

  it('TC가 있어도 준비 상태를 유지하고 행 수를 보인다', async () => {
    stubQaList({
      items: [qaListCase(1, '로그인 흐름', 'preparing', QA_LIST_HANEUL)],
      workbook: true,
    });
    const { screen } = await renderQaList(PAGE);
    const table = screen.getByRole('table', { name: 'QA 건' });
    await expect.element(table.getByText('로그인 흐름')).toBeVisible();
    await expect.element(table.getByText('준비')).toBeVisible();
    await expect.element(table.getByText('5')).toBeVisible();
    await expect.element(table.getByText('0')).toBeVisible();
  });

  it('마감 기본은 전체이고 늦은 순으로 바꾼다', async () => {
    stubQaList({
      items: [
        {
          ...qaListCase(1, '빠른 건', 'preparing', QA_LIST_HANEUL),
          dueOn: '2026-12-10',
        },
        {
          ...qaListCase(2, '늦은 건', 'preparing', QA_LIST_HANEUL),
          dueOn: '2026-12-31',
        },
      ],
    });
    const { screen } = await renderQaList(PAGE);
    const table = screen.getByRole('table', { name: 'QA 건' });
    await expect.element(table.getByText('빠른 건')).toBeVisible();
    await expect
      .element(screen.getByRole('combobox', { name: '마감' }))
      .toHaveTextContent('마감: 전체');
    await screen.getByRole('combobox', { name: '마감' }).click();
    await screen.getByRole('option', { name: '마감: 늦은 순' }).click();
    const names = table
      .getByRole('link')
      .elements()
      .map((link) => link.textContent);
    expect(names).toEqual(['늦은 건', '빠른 건']);
  });

  it('번호와 이름은 상세로 가는 링크다', async () => {
    stubQaList({
      items: [qaListCase(1, '로그인 흐름', 'preparing', QA_LIST_HANEUL)],
    });
    const { screen } = await renderQaList(PAGE);
    const link = screen.getByRole('link', { name: 'QA-1 로그인 흐름' });
    await expect.element(link).toBeVisible();
    await expect
      .element(link)
      .toHaveAttribute('href', '/w/polaris/p/ATLAS/qa/QA-1');
  });
});
