import type { QaBugDetail } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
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
const OTHERS = { createdBy: DEV, assignee: DEV, assignedBy: JIEUN };

function triaged(item: QaBugDetail, { body }: ApiCall): QaBugDetail {
  return {
    ...item,
    ...(body as Partial<QaBugDetail>),
    activities: [
      {
        id: '0193f6b0-0000-7000-8000-000000000101',
        actor: ME,
        via: null,
        body: '담당 파트를 바꿨습니다',
        detail: {
          type: 'triage',
          changes: [{ field: 'owner_part', before: null, after: 'backend' }],
        },
        createdAt: BUG_AT,
      },
    ],
  };
}

function triageBodies(calls: readonly ApiCall[]) {
  return calls
    .filter(
      ({ method, path }) =>
        method === HttpMethod.Post && path === `${BUG_PATH}/triage`,
    )
    .map(({ body }) => body);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('상세에서 심각도와 담당 파트 수정', () => {
  useViewport({ width: 1280, height: 800 });

  it('올린 사람도 담당자도 아닌 팀원이 고치고 기록에 이전 값과 바뀐 값이 보인다', async () => {
    const calls = stubBugDetail(
      bugDetail({ ...OTHERS, status: 'awaiting_fix', ownerPart: null }),
      triaged,
    );
    const { screen } = await renderAt(DETAIL);
    const severity = screen.getByRole('combobox', { name: '심각도' });
    await severity.click();
    await expect
      .element(screen.getByRole('option', { name: 'Improvement' }))
      .not.toBeInTheDocument();
    await screen.getByRole('option', { name: 'Critical' }).click();
    await expect.element(severity).toHaveTextContent('Critical');

    const part = screen.getByRole('combobox', { name: '담당 파트' });
    await expect.element(part).toHaveTextContent('없음');
    await part.click();
    await screen.getByRole('option', { name: '백엔드' }).click();
    await expect.element(part).toHaveTextContent('백엔드');
    await expect.element(screen.getByText('이전: 없음')).toBeVisible();
    await expect.element(screen.getByText('변경: 백엔드')).toBeVisible();

    await part.click();
    await screen.getByRole('option', { name: '없음' }).click();
    await expect.element(part).toHaveTextContent('없음');
    expect(triageBodies(calls)).toEqual([
      { severity: 'critical' },
      { ownerPart: 'backend' },
      { ownerPart: null },
    ]);
  });

  it('같은 값을 고르면 저장하지 않는다', async () => {
    const calls = stubBugDetail(bugDetail(), triaged);
    const { screen } = await renderAt(DETAIL);
    await screen.getByRole('combobox', { name: '심각도' }).click();
    await screen.getByRole('option', { name: 'Major' }).click();
    await screen.getByRole('combobox', { name: '담당 파트' }).click();
    await screen.getByRole('option', { name: '프론트' }).click();
    expect(triageBodies(calls)).toEqual([]);
  });

  it('개선 제안은 담당 파트만 고칠 수 있다', async () => {
    stubBugDetail(
      bugDetail({ kind: 'improvement', severity: 'improvement' }),
      triaged,
    );
    const { screen } = await renderAt(DETAIL);
    await expect
      .element(screen.getByRole('combobox', { name: '담당 파트' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('combobox', { name: '심각도' }))
      .not.toBeInTheDocument();
  });

  it.each([
    ['작성 중', { status: 'drafting' }],
    ['완료', { status: 'done' }],
    ['보류', { status: 'on_hold' }],
    ['장애 종류', { kind: 'incident', status: 'awaiting_fix' }],
  ] as const)('%s이면 보기만 한다', async (_, extra) => {
    stubBugDetail(bugDetail(extra), triaged);
    const { screen } = await renderAt(DETAIL);
    await expect.element(screen.getByText('프론트')).toBeVisible();
    await expect
      .element(screen.getByRole('combobox', { name: '담당 파트' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('combobox', { name: '심각도' }))
      .not.toBeInTheDocument();
  });

  it('저장에 실패하면 이유를 보이고 값을 그대로 둔다', async () => {
    stubBugDetail(bugDetail(), () => ({
      status: 500,
      body: { detail: '저장 실패' },
    }));
    const { screen } = await renderAt(DETAIL);
    const severity = screen.getByRole('combobox', { name: '심각도' });
    await severity.click();
    await screen.getByRole('option', { name: 'Minor' }).click();
    await expect.element(screen.getByRole('alert')).toBeVisible();
    await expect.element(severity).toHaveTextContent('Major');
  });
});
