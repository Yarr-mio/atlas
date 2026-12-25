import type { QaCase, QaCompletion } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MET, UNMET } from '@/routes/testing/qa-completion-stub';
import { PROJECT_PATH, qaCase, stubQa } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';
import { useViewport } from '@/shared/testing/viewport';

const OTHER = { userId: '0193f6b0-0000-7000-8000-000000000009', name: '지은' };

function open(
  extra: Partial<QaCase>,
  completion: QaCompletion = MET,
  conflict?: string,
) {
  stubQa({
    item: qaCase(3, '회원가입 흐름', extra),
    completion,
    ...(conflict === undefined ? {} : { conflict }),
  });
  return renderAt(`${PROJECT_PATH}/qa/QA-3?tab=progress`);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('L09-2 완료 요청', () => {
  useViewport({ width: 1280, height: 800 });

  it('조건을 못 채우면 남은 문제를 적어야 요청하고 확인 대기가 된다', async () => {
    const { screen } = await open({ status: 'second_test' }, UNMET);
    const conditions = screen.getByRole('list', { name: '완료 조건' });
    await expect
      .element(conditions.getByText('11 / 12 · TC-07 실패'))
      .toBeVisible();
    await expect.element(conditions.getByText('미충족')).toBeVisible();

    await screen.getByRole('button', { name: '완료 요청' }).click();
    const dialog = screen.getByRole('dialog', { name: '완료 요청' });
    const submit = dialog.getByRole('button', { name: '완료 요청' });
    await expect.element(dialog.getByText('미충족')).toBeVisible();
    await expect.element(submit).toBeDisabled();
    const memo = dialog.getByRole('textbox', { name: '남은 문제' });
    await memo.fill('   ');
    await expect.element(submit).toBeDisabled();
    await memo.fill('TC-07 실패: 1.4.1에서 수정 예정');
    await submit.click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(screen.getByText('확인 대기')).toBeVisible();
    const remaining = screen.getByRole('region', { name: '남은 문제' });
    await expect
      .element(remaining.getByText('TC-07 실패: 1.4.1에서 수정 예정'))
      .toBeVisible();
    await expect
      .element(remaining.getByText('완료 요청 · 하늘 · 방금'))
      .toBeVisible();
  });

  it('조건을 모두 채우면 메모 없이 요청한다', async () => {
    const { screen } = await open({ status: 'second_test' });
    await screen.getByRole('button', { name: '완료 요청' }).click();
    const dialog = screen.getByRole('dialog', { name: '완료 요청' });
    await dialog.getByRole('button', { name: '완료 요청' }).click();
    await expect.element(screen.getByText('확인 대기')).toBeVisible();
    await expect.element(screen.getByText('남은 문제 없음')).toBeVisible();
  });

  it('담당자가 아니면 완료 요청 버튼이 없다', async () => {
    const { screen } = await open({ assignees: [OTHER] });
    await expect
      .element(screen.getByRole('list', { name: '완료 조건' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '완료 요청' }))
      .not.toBeInTheDocument();
  });
});

describe('L09 완료 확인', () => {
  useViewport({ width: 1280, height: 800 });
  const waiting: Partial<QaCase> = {
    status: 'awaiting_confirmation',
    assignees: [OTHER],
    createdBy: OTHER,
  };

  it('지정한 사람이 아닌 팀원도 확인하면 완료가 되고 기록이 남는다', async () => {
    const { screen } = await open(waiting);
    await screen.getByRole('button', { name: '확인', exact: true }).click();
    await expect
      .element(screen.getByText('완료', { exact: true }))
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole('region', { name: '기록' })
          .getByText('완료 확인 · 하늘 · 방금'),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '되돌리기' }))
      .not.toBeInTheDocument();
  });

  it.each([
    ['이유를 적고', '결제 실패를 다시 확인해 주세요'],
    ['이유 없이', ''],
  ])('%s 되돌리면 2차 테스트가 되고 기록이 남는다', async (_name, reason) => {
    const { screen } = await open(waiting);
    await screen.getByRole('button', { name: '되돌리기' }).click();
    const dialog = screen.getByRole('dialog', { name: '되돌리기' });
    if (reason !== '') {
      await dialog.getByRole('textbox', { name: '이유 (선택)' }).fill(reason);
    }
    await dialog.getByRole('button', { name: '되돌리기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(screen.getByText('2차 테스트', { exact: true }))
      .toBeVisible();
    const history = screen.getByRole('region', { name: '기록' });
    await expect
      .element(history.getByText('되돌리기 · 하늘 · 방금'))
      .toBeVisible();
    if (reason !== '') {
      await expect.element(history.getByText(reason)).toBeVisible();
    }
  });

  it('되돌리기 창에서 취소하면 확인 대기로 남는다', async () => {
    const { screen } = await open(waiting);
    await screen.getByRole('button', { name: '되돌리기' }).click();
    const dialog = screen.getByRole('dialog', { name: '되돌리기' });
    await dialog.getByRole('button', { name: '취소' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(screen.getByText('확인 대기')).toBeVisible();
  });

  it('다른 사람이 먼저 처리했으면 서버 문구를 알린다', async () => {
    const message = 'QA 건 상태가 이미 바뀌었습니다.';
    const { screen } = await open(waiting, MET, message);
    await screen.getByRole('button', { name: '확인', exact: true }).click();
    await expect.element(screen.getByRole('alert')).toHaveTextContent(message);
  });
});

describe('L09 회차별 결과', () => {
  useViewport({ width: 1280, height: 800 });

  function cells(row: { element: () => Element }): Array<string | null> {
    return [...row.element().querySelectorAll('td')].map(
      (cell) => cell.textContent,
    );
  }

  it('2차 결과 열이 없으면 1차 줄만 보인다', async () => {
    const { screen } = await open({});
    const table = screen.getByRole('table', { name: '회차별 결과' });
    await expect.element(table).toBeVisible();
    expect(table.getByRole('row').elements()).toHaveLength(2);
    expect(cells(table.getByRole('row').nth(1))).toEqual([
      '1차',
      '12',
      '0',
      '0',
      '0',
      '없음',
    ]);
  });

  it('1차와 2차의 개수를 보이고 버그를 누르면 상세로 간다', async () => {
    const { screen, router } = await open(
      {},
      {
        ...MET,
        rounds: [
          {
            round: 'first',
            counts: { pass: 26, fail: 3, inProgress: 1, notRun: 2 },
            bugs: [
              { key: 'BUG-11', severity: 'major' },
              { key: 'BUG-13', severity: 'minor' },
            ],
          },
          {
            round: 'second',
            counts: { pass: 3, fail: 0, inProgress: 0, notRun: 0 },
            bugs: [],
          },
        ],
      },
    );
    const table = screen.getByRole('table', { name: '회차별 결과' });
    await expect.element(table).toBeVisible();
    expect(cells(table.getByRole('row').nth(1))).toEqual([
      '1차',
      '26',
      '3',
      '1',
      '2',
      'BUG-11 · BUG-13(Minor)',
    ]);
    expect(cells(table.getByRole('row').nth(2))).toEqual([
      '2차',
      '3',
      '0',
      '0',
      '0',
      '재테스트 대상만',
    ]);
    await table.getByRole('link', { name: 'BUG-13(Minor)' }).click();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `${PROJECT_PATH}/qa/bugs/BUG-13`,
      ),
    );
  });
});

describe('진행 상태 메뉴', () => {
  useViewport({ width: 1280, height: 800 });

  it('확인 대기와 완료는 고를 수 없다', async () => {
    const { screen } = await open({ status: 'first_test' });
    await screen.getByRole('button', { name: '진행 상태' }).click();
    await expect
      .element(screen.getByRole('menuitemradio', { name: '2차 테스트' }))
      .toBeVisible();
    expect(
      screen
        .getByRole('menuitemradio')
        .elements()
        .map((item) => item.textContent),
    ).toEqual(['준비', '진행 중', '1차 테스트', '2차 테스트']);
  });

  it('확인 대기 중에는 상태를 직접 바꿀 수 없다', async () => {
    const { screen } = await open({ status: 'awaiting_confirmation' });
    await expect.element(screen.getByText('확인 대기')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '진행 상태' }))
      .not.toBeInTheDocument();
  });
});
