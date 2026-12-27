import type { QaBugActivity } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import {
  BUG_AT,
  BUG_PATH,
  bugDetail,
  DEV,
  ME,
  stubBugDetail,
} from '@/routes/testing/qa-bug-stub';
import { PROJECT_PATH } from '@/routes/testing/qa-detail-stub';
import { renderAt } from '@/routes/testing/render-route';

const DETAIL = `${PROJECT_PATH}/qa/bugs/BUG-12`;
const MEMO = '진입 경로를 알려 주세요';
const STEPS = '홈에서 진입 뒤 뒤로가기';

function activity(id: number, extra: Partial<QaBugActivity>): QaBugActivity {
  return {
    id: `0193f6b0-0000-7000-8000-00000000010${id}`,
    actor: ME,
    via: null,
    body: '',
    detail: null,
    createdAt: BUG_AT,
    ...extra,
  };
}

const REQUEST = activity(1, {
  actor: DEV,
  body: `재현 필요 · 재현 불가 · ${MEMO}`,
  detail: { type: 'repro_request', reason: 'not_reproducible', memo: MEMO },
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('재현 정보 보완', () => {
  useViewport({ width: 1280, height: 800 });

  it('담당 개발자는 이유와 필요한 것을 채워야 돌려보낸다', async () => {
    const calls = stubBugDetail(
      bugDetail({ assignee: ME, createdBy: DEV, status: 'awaiting_fix' }),
      (item) => ({ ...item, status: 'needs_repro', activities: [REQUEST] }),
    );
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: '재현 필요' }).click();
    const dialog = screen.getByRole('dialog', {
      name: '재현 필요로 돌려보내기',
    });
    const submit = dialog.getByRole('button', { name: '돌려보내기' });
    await dialog.getByLabelText('필요한 것').fill(MEMO);
    await expect.element(submit).toBeDisabled();
    await dialog.getByRole('radio', { name: '재현 불가' }).click();
    await submit.click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(calls).toContainEqual({
      method: HttpMethod.Post,
      path: `${BUG_PATH}/needs-repro`,
      body: { reason: 'not_reproducible', memo: MEMO },
    });
  });

  it('보고자는 요청을 보고 본문을 고친 뒤 다시 올린다', async () => {
    const calls = stubBugDetail(
      bugDetail({ reproSteps: '뒤로가기', activities: [REQUEST] }),
      (item, call) =>
        call.path.endsWith('/resubmit')
          ? { ...item, status: 'awaiting_fix' }
          : {
              ...item,
              reproSteps: STEPS,
              activities: [
                REQUEST,
                activity(2, {
                  body: '재현 정보를 보완했습니다',
                  detail: {
                    type: 'supplement',
                    changes: [
                      {
                        field: 'repro_steps',
                        before: '뒤로가기',
                        after: STEPS,
                      },
                    ],
                  },
                }),
              ],
            },
    );
    const { screen } = await renderAt(DETAIL);
    await expect.element(screen.getByText(`필요한 것: ${MEMO}`)).toBeVisible();
    const resubmit = screen.getByRole('button', { name: '다시 올리기' });
    await expect.element(resubmit).toBeDisabled();

    await screen.getByRole('button', { name: '본문 고치기' }).click();
    const dialog = screen.getByRole('dialog', { name: '본문 고치기' });
    await expect
      .element(dialog.getByRole('radiogroup', { name: '종류' }))
      .not.toBeInTheDocument();
    await expect
      .element(dialog.getByRole('combobox', { name: '담당 파트' }))
      .not.toBeInTheDocument();
    await dialog.getByLabelText('재현 절차').fill(STEPS);
    await dialog.getByRole('button', { name: '저장' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    const saved = calls.find(({ path }) => path === `${BUG_PATH}/supplement`);
    expect(saved?.body).toMatchObject({ kind: 'bug', reproSteps: STEPS });
    expect(saved?.body).not.toHaveProperty('links');
    expect(saved?.body).not.toHaveProperty('attachments');
    expect(saved?.body).not.toHaveProperty('ownerPart');

    await expect.element(screen.getByText('이전: 뒤로가기')).toBeVisible();
    await expect.element(screen.getByText(`변경: ${STEPS}`)).toBeVisible();
    await resubmit.click();
    await expect.element(resubmit).not.toBeInTheDocument();
    expect(calls.map(({ path }) => path)).toContain(`${BUG_PATH}/resubmit`);
  });

  it('저장에 실패하면 입력과 창을 유지하고 이유를 보인다', async () => {
    stubBugDetail(bugDetail({ activities: [REQUEST] }), () => ({
      status: 500,
      body: { detail: '저장 실패' },
    }));
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: '본문 고치기' }).click();
    const dialog = screen.getByRole('dialog', { name: '본문 고치기' });
    await dialog.getByLabelText('재현 절차').fill(STEPS);
    await dialog.getByRole('button', { name: '저장' }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();
    await expect.element(dialog.getByLabelText('재현 절차')).toHaveValue(STEPS);
  });

  it('보고자가 아니면 보완 버튼이 없다', async () => {
    stubBugDetail(
      bugDetail({ createdBy: DEV, activities: [REQUEST] }),
      (item) => item,
    );
    const { screen } = await renderAt(DETAIL);
    await expect.element(screen.getByText(`필요한 것: ${MEMO}`)).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '본문 고치기' }))
      .not.toBeInTheDocument();
  });
});
