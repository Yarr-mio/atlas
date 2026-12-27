import type { QaBugDetail } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, HttpMethod } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { renderAt } from '@/routes/testing/render-route';
import {
  PROJECT_PATH,
  SHELL,
  TEAM,
  TEAM_PATH,
} from '@/routes/testing/qa-detail-stub';

const BUG_ID = '0193f6b0-0000-7000-8000-0000000000b1';
const BUG_PATH = `/workspaces/polaris/projects/ATLAS/qa-bugs/${BUG_ID}`;
const ME = { userId: '0193f6b0-0000-7000-8000-000000000001', name: '하늘' };
const DEV = { userId: '0193f6b0-0000-7000-8000-000000000002', name: '민석' };
const SEOYEON = {
  userId: '0193f6b0-0000-7000-8000-000000000003',
  name: '서연',
};
const MEMO = '1.4.1 빌드에서 다시 확인';

function bugDetail(extra: Partial<QaBugDetail>): QaBugDetail {
  return {
    id: BUG_ID,
    seq: 12,
    key: 'BUG-12',
    kind: 'bug',
    title: '동의 풀림',
    featureArea: '홈',
    severity: 'major',
    environment: 'stg',
    ownerPart: 'frontend',
    status: 'needs_repro',
    reopened: false,
    urgent: false,
    qaCaseId: null,
    qaCaseKey: null,
    deviceInfo: null,
    repro: null,
    reproSteps: null,
    expectedResult: null,
    actualResult: null,
    currentUi: null,
    expectedAfter: null,
    wantedChange: null,
    requestReason: null,
    keepImpact: null,
    symptom: null,
    impactScope: null,
    followUp: null,
    urgentAction: null,
    rootAction: null,
    links: [],
    attachments: [],
    createdBy: DEV,
    assignee: DEV,
    assignedBy: ME,
    fixRound: 0,
    fixes: [],
    activities: [],
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    ...extra,
  };
}

function stubBug(extra: Partial<QaBugDetail> = {}): ApiCall[] {
  const projects = readProjects(fakeProjects());
  let item = bugDetail(extra);
  return stubShellApi(SHELL, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === `${BUG_PATH}/hold`) {
      item = { ...item, status: 'on_hold' };
      return { body: item };
    }
    if (call.path === `${BUG_PATH}/reopen`) {
      item = { ...item, status: 'awaiting_fix', reopened: true };
      return { body: item };
    }
    if (call.path === `${BUG_PATH}/reassign`) {
      item = {
        ...item,
        status: 'awaiting_fix',
        assignee: SEOYEON,
        assignedBy: ME,
      };
      return { body: item };
    }
    if (call.path.endsWith('/qa-bugs/assignee-options')) {
      return {
        body: {
          items: [DEV, SEOYEON].map((user) => ({ ...user, fixCount: 0 })),
        },
      };
    }
    if (call.path.endsWith('/qa-bugs/by-seq/12')) {
      return { body: item };
    }
    return projects(call);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('버그 리포트 보류', () => {
  useViewport({ width: 1280, height: 800 });

  it('사유와 메모를 채워야 보류하고 다시 열면 재오픈 칩이 붙는다', async () => {
    const calls = stubBug();
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await screen.getByRole('button', { name: '보류' }).click();
    const dialog = screen.getByRole('dialog', { name: '보류' });
    const submit = dialog.getByRole('button', { name: '보류' });
    await expect.element(submit).toBeDisabled();
    await dialog.getByLabelText('메모').fill(MEMO);
    await expect.element(submit).toBeDisabled();
    await dialog.getByRole('radio', { name: '재현 안 됨' }).click();
    await submit.click();

    await expect.element(dialog).not.toBeInTheDocument();
    expect(calls).toContainEqual({
      method: HttpMethod.Post,
      path: `${BUG_PATH}/hold`,
      body: { reason: 'not_reproducible', memo: MEMO },
    });
    await screen.getByRole('button', { name: '다시 열기' }).click();
    await expect.element(screen.getByText('재오픈')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '보류' }))
      .toBeVisible();
  });

  it('지정한 사람이 아니면 보류 버튼이 없다', async () => {
    stubBug({ assignedBy: DEV });
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await expect
      .element(screen.getByRole('heading', { name: '동의 풀림' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '보류' }))
      .not.toBeInTheDocument();
  });

  it('담당 바꾸기는 지금 담당을 빼고 보여 주고 고르면 바뀐다', async () => {
    const calls = stubBug();
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await screen.getByRole('button', { name: '담당 바꾸기' }).click();
    const menu = screen.getByRole('menu', { name: '담당 개발자' });
    await expect
      .element(menu.getByRole('menuitem', { name: '서연' }))
      .toBeVisible();
    await expect
      .element(menu.getByRole('menuitem', { name: '민석' }))
      .not.toBeInTheDocument();
    await menu.getByRole('menuitem', { name: '서연' }).click();
    await expect
      .poll(() => calls)
      .toContainEqual({
        method: HttpMethod.Post,
        path: `${BUG_PATH}/reassign`,
        body: { assigneeId: SEOYEON.userId },
      });
    await screen.getByRole('button', { name: '담당 바꾸기' }).click();
    await expect
      .element(menu.getByRole('menuitem', { name: '민석' }))
      .toBeVisible();
  });

  it.each([
    ['지정한 사람도 담당자도 아닌 팀원', DEV],
    ['담당자', ME],
  ])(
    '%s도 담당을 바꾸고 새로 지정한 사람으로 보류할 수 있다',
    async (_, assignee) => {
      const calls = stubBug({ assignee, assignedBy: DEV });
      const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
      const reassign = screen.getByRole('button', { name: '담당 바꾸기' });
      await expect.element(reassign).toBeVisible();
      const hold = screen.getByRole('button', { name: '보류' });
      await expect.element(hold).not.toBeInTheDocument();
      await reassign.click();
      await screen
        .getByRole('menu', { name: '담당 개발자' })
        .getByRole('menuitem', { name: '서연' })
        .click();
      await expect.element(hold).toBeVisible();
      expect(calls).toContainEqual({
        method: HttpMethod.Post,
        path: `${BUG_PATH}/reassign`,
        body: { assigneeId: SEOYEON.userId },
      });
    },
  );

  it('담당을 지정하면 보류가 속성 머리의 담당 바꾸기 옆에 있다', async () => {
    stubBug();
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    const hold = screen.getByRole('button', { name: '보류' });
    const reassign = screen.getByRole('button', { name: '담당 바꾸기' });
    await expect.element(hold).toBeVisible();
    await expect.element(reassign).toBeVisible();
    const holdBox = hold.element().getBoundingClientRect();
    const reassignBox = reassign.element().getBoundingClientRect();
    expect(holdBox.top).toBe(reassignBox.top);
    expect(holdBox.right).toBeLessThan(reassignBox.left);
    expect(reassignBox.right).toBeLessThanOrEqual(window.innerWidth);
    await expect
      .element(screen.getByText('담당 지정 전'))
      .not.toBeInTheDocument();
  });

  it('지정 전에는 팀원이 바로 보류할 수 있고 보류 중에는 지정이 없다', async () => {
    stubBug({ assignee: null, assignedBy: null, status: 'awaiting_fix' });
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    const assign = screen.getByRole('button', { name: '지정', exact: true });
    await expect.element(assign).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '담당 바꾸기' }))
      .not.toBeInTheDocument();
    await screen.getByRole('button', { name: '보류' }).click();
    const dialog = screen.getByRole('dialog', { name: '보류' });
    await dialog.getByRole('radio', { name: '중복' }).click();
    await dialog.getByLabelText('메모').fill(MEMO);
    await dialog.getByRole('button', { name: '보류' }).click();
    await expect
      .element(screen.getByRole('button', { name: '다시 열기' }))
      .toBeVisible();
    await expect.element(assign).not.toBeInTheDocument();
  });
});
