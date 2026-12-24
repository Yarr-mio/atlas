import type { QaBugFix, QaBugKind } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useViewport } from '@/shared/testing/viewport';
import {
  BUG_AT,
  BUG_PATH,
  bugDetail,
  DEV,
  JIEUN,
  ME,
  stubBugDetail,
} from '@/routes/testing/qa-bug-stub';
import { PROJECT_PATH } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';

const DETAIL = `${PROJECT_PATH}/qa/bugs/BUG-12`;
const PASS_RECORD = '재검증을 통과했습니다 · 환경 STG · 체크 유지 확인';

const FIX: QaBugFix = {
  id: '0193f6b0-0000-7000-8000-000000000201',
  round: 1,
  cause: '세션에 저장하지 않음',
  action: '세션에 저장',
  extraAction: '다른 단계도 확인',
  deploy: null,
  links: [],
  via: null,
  verifier: ME,
  failMemo: null,
  failEnvironment: null,
  failBy: null,
  createdBy: DEV,
  createdAt: BUG_AT,
};

function waitingBug(kind: QaBugKind, fix: QaBugFix) {
  return bugDetail({
    kind,
    status: 'awaiting_reverify',
    fixRound: 1,
    fixes: [fix],
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('해결 카드의 추가 조치', () => {
  useViewport({ width: 1280, height: 800 });

  it.each([
    ['bug', '추가 조치: 다른 단계도 확인'],
    ['incident', '추가 조치: 다른 단계도 확인'],
    ['improvement', '유지: 다른 단계도 확인'],
  ] as const)('%s 종류의 이름으로 보인다', async (kind, line) => {
    stubBugDetail(waitingBug(kind, FIX), (item) => item);
    const { screen } = await renderAt(DETAIL);
    await expect.element(screen.getByText(line)).toBeVisible();
  });

  it('입력하지 않으면 줄을 보이지 않는다', async () => {
    stubBugDetail(
      waitingBug('bug', { ...FIX, extraAction: null }),
      (item) => item,
    );
    const { screen } = await renderAt(DETAIL);
    await expect.element(screen.getByText('조치: 세션에 저장')).toBeVisible();
    await expect
      .element(screen.getByText(/추가 조치:/))
      .not.toBeInTheDocument();
  });
});

describe('재검증 통과 메모', () => {
  useViewport({ width: 1280, height: 800 });

  it('메모를 보내고 기록에 보인다', async () => {
    const calls = stubBugDetail(
      { ...waitingBug('bug', FIX), assignedBy: JIEUN },
      (item) => ({
        ...item,
        status: 'done',
        activities: [
          {
            id: '0193f6b0-0000-7000-8000-000000000101',
            actor: ME,
            via: null,
            body: PASS_RECORD,
            detail: null,
            createdAt: BUG_AT,
          },
        ],
      }),
    );
    const { screen } = await renderAt(DETAIL);
    await screen
      .getByRole('textbox', { name: '메모', exact: true })
      .fill('체크 유지 확인');
    await screen.getByRole('button', { name: '재검증 통과' }).click();
    await expect.element(screen.getByText(PASS_RECORD)).toBeVisible();
    expect(
      calls.find(({ path }) => path === `${BUG_PATH}/reverify`)?.body,
    ).toMatchObject({
      result: 'pass',
      environment: 'stg',
      memo: '체크 유지 확인',
    });
  });
});
