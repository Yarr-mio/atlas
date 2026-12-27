import type { QaBugDetail } from '@polaris/schema';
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
const EDIT = '본문 고치기';
const TITLE = '뒤로가기를 누르면 동의가 풀림';
const STEPS = '가입 뒤 뒤로가기';

function edited(item: QaBugDetail): QaBugDetail {
  return {
    ...item,
    title: TITLE,
    reproSteps: STEPS,
    activities: [
      {
        id: '0193f6b0-0000-7000-8000-000000000101',
        actor: ME,
        via: null,
        body: '리포트 본문을 고쳤습니다',
        detail: {
          type: 'edit',
          changes: [
            { field: 'title', before: item.title, after: TITLE },
            { field: 'repro_steps', before: null, after: STEPS },
          ],
        },
        createdAt: BUG_AT,
      },
    ],
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('올린 리포트의 제목과 본문 수정', () => {
  useViewport({ width: 1280, height: 800 });

  it('보고자가 제목과 본문을 고치면 화면과 기록에 바뀐 값이 보인다', async () => {
    const calls = stubBugDetail(bugDetail({ status: 'fixing' }), edited);
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: EDIT }).click();
    const dialog = screen.getByRole('dialog', { name: EDIT });
    await dialog.getByLabelText('제목').fill(TITLE);
    await dialog.getByLabelText('재현 절차').fill(STEPS);
    await dialog.getByRole('button', { name: '저장' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('heading', { name: TITLE }))
      .toBeVisible();
    await expect.element(screen.getByText('이전: 동의 풀림')).toBeVisible();
    await expect.element(screen.getByText('이전: 없음')).toBeVisible();
    await expect.element(screen.getByText(`변경: ${STEPS}`)).toBeVisible();

    const saved = calls.find(({ path }) => path === `${BUG_PATH}/supplement`);
    expect(saved?.method).toBe(HttpMethod.Post);
    expect(saved?.body).toMatchObject({ title: TITLE, reproSteps: STEPS });
    for (const kept of ['severity', 'ownerPart', 'links', 'attachments']) {
      expect(saved?.body).not.toHaveProperty(kept);
    }
  });

  it('고치는 사이 상태가 바뀌어도 창과 입력이 남고 이유를 보인다', async () => {
    let item = bugDetail({ status: 'awaiting_reverify' });
    stubBugDetail(
      item,
      () => {
        item = { ...item, status: 'done' };
        return {
          status: 409,
          body: { detail: '리포트 상태가 이미 바뀌었습니다.' },
        };
      },
      () => ({ body: item }),
    );
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('button', { name: EDIT }).click();
    const dialog = screen.getByRole('dialog', { name: EDIT });
    await dialog.getByLabelText('재현 절차').fill(STEPS);
    await dialog.getByRole('button', { name: '저장' }).click();
    await expect.element(dialog.getByRole('alert')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: EDIT }))
      .not.toBeInTheDocument();
    await expect.element(dialog.getByLabelText('재현 절차')).toHaveValue(STEPS);
  });

  it.each([
    ['보고자가 아니면', { status: 'fixing', createdBy: DEV }],
    ['완료면', { status: 'done' }],
    ['보류면', { status: 'on_hold' }],
    ['장애 종류면', { status: 'fixing', kind: 'incident' }],
  ] as const)('%s 버튼이 없다', async (_, extra) => {
    stubBugDetail(bugDetail(extra), (item) => item);
    const { screen } = await renderAt(DETAIL);
    await expect
      .element(screen.getByRole('heading', { name: '동의 풀림' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: EDIT }))
      .not.toBeInTheDocument();
  });
});
