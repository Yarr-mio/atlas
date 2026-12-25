import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { type ApiCall, type ApiReply } from '@/shared/testing/stub-api';
import { bugDetail } from '@/routes/testing/qa-bug-stub';
import { renderAt } from '@/routes/testing/render-route';
import { useViewport } from '@/shared/testing/viewport';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_PATH = '/workspaces/polaris';
const MEMBERS_PATH = '/workspaces/polaris/members';
const SHELL: FakeShell = {
  me: {
    id: '0193f6b0-0000-7000-8000-000000000001',
    name: '민석',
    email: 'minseok@example.com',
  },
  workspaces: [{ slug: 'polaris', name: 'Polaris 팀', role: 'owner' }],
};
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};

const BUGS_PATH = '/workspaces/polaris/projects/ATLAS/qa-bugs';
const SEOYEON = {
  userId: '0193f6b0-0000-7000-8000-000000000002',
  name: '서연',
  email: 'seoyeon@example.com',
  avatarUrl: null,
  role: 'member' as const,
};

function qaShellApi() {
  const projects = readProjects(fakeProjects());
  return (call: ApiCall): ApiReply => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === MEMBERS_PATH) {
      return { body: { items: [SEOYEON] } };
    }
    if (call.path.endsWith('/qa-bugs/assignee-options')) {
      return { body: { items: [] } };
    }
    if (call.path.endsWith('/qa-bugs/by-seq/12')) {
      return {
        body: {
          id: '0193f6b0-0000-7000-8000-0000000000b1',
          seq: 12,
          key: 'BUG-12',
          kind: 'bug',
          title: '동의 풀림',
          featureArea: '홈',
          severity: 'major',
          environment: 'stg',
          ownerPart: 'frontend',
          status: 'awaiting_fix',
          reopened: false,
          urgent: false,
          qaCaseId: null,
          qaCaseKey: null,
          deviceInfo: 'iPhone',
          repro: 'always',
          reproSteps: '뒤로가기',
          expectedResult: '유지',
          actualResult: '풀림',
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
          createdBy: {
            userId: '0193f6b0-0000-7000-8000-000000000001',
            name: '하늘',
          },
          assignee: null,
          assignedBy: null,
          fixRound: 0,
          fixes: [],
          activities: [],
          createdAt: '2026-12-10T00:00:00.000Z',
          updatedAt: '2026-12-10T00:00:00.000Z',
        },
      };
    }
    if (call.path.startsWith(BUGS_PATH)) {
      return { body: { items: [] } };
    }
    return projects(call);
  };
}

let calls: ApiCall[];

beforeEach(() => {
  calls = stubShellApi(SHELL, qaShellApi());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('QA 버그 리포트 자리', () => {
  useViewport({ width: 1280, height: 800 });

  it('목록은 버그 리포트 화면을 열고 상세는 리포트 본문을 연다', async () => {
    const bugs = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    await expect
      .element(bugs.screen.getByRole('heading', { name: '버그 리포트' }))
      .toBeVisible();
    await expect
      .element(bugs.screen.getByText('버그 리포트가 없습니다'))
      .toBeVisible();
    await expect
      .element(bugs.screen.getByRole('navigation', { name: '경로' }))
      .toHaveTextContent('/QA/버그 리포트');
    await bugs.screen.getByRole('button', { name: '새 리포트' }).click();
    await expect
      .element(bugs.screen.getByRole('dialog', { name: '버그 리포트' }))
      .toBeVisible();
    const kinds = bugs.screen.getByRole('radiogroup', { name: '종류' });
    expect(
      kinds
        .getByRole('radio')
        .elements()
        .map((radio) => radio.textContent),
    ).toEqual(['버그', '개선 제안']);
    await bugs.screen.unmount();
    const report = await renderAt(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await expect
      .element(report.screen.getByRole('heading', { name: '동의 풀림' }))
      .toBeVisible();
    await expect.element(report.screen.getByText('BUG-12')).toBeVisible();
    await expect.element(report.screen.getByText('속성')).toBeVisible();
    await expect
      .element(report.screen.getByRole('button', { name: '지정' }))
      .toBeVisible();
    await expect
      .element(report.screen.getByLabelText('기록 남기기'))
      .toBeVisible();
    await report.screen.getByRole('button', { name: '지정' }).click();
    await expect
      .element(report.screen.getByRole('menu', { name: '담당 개발자' }))
      .toBeVisible();
  });

  it('임시 저장한 장애 종류는 작성 창이 아니라 상세로 연다', async () => {
    const draft = bugDetail({ kind: 'incident', status: 'drafting' });
    const reply = qaShellApi();
    stubShellApi(SHELL, (call) =>
      call.path.startsWith(`${BUGS_PATH}?`)
        ? { body: { items: [draft] } }
        : reply(call),
    );
    const { screen, router } = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    await screen.getByText('BUG-12').click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${PROJECT_PATH}/qa/bugs/BUG-12`);
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('담당 필터는 팀원 목록에서 고르고 전체로 되돌린다', async () => {
    const { screen } = await renderAt(`${PROJECT_PATH}/qa/bugs`);
    const assignee = screen.getByRole('combobox', { name: '담당' });
    const lastList = () =>
      calls.filter((call) => call.path.startsWith(`${BUGS_PATH}?`)).at(-1)
        ?.path;
    await expect.element(assignee).toHaveTextContent('담당: 전체');
    await expect.poll(lastList).toBe(`${BUGS_PATH}?filter=open`);

    await assignee.click();
    await screen.getByRole('option', { name: '담당: 서연' }).click();
    await expect.element(assignee).toHaveTextContent('담당: 서연');
    await expect
      .poll(lastList)
      .toBe(`${BUGS_PATH}?assigneeId=${SEOYEON.userId}&filter=open`);

    await screen.getByRole('combobox', { name: '상태' }).click();
    await screen.getByRole('option', { name: '상태: 전체' }).click();
    await expect
      .poll(lastList)
      .toBe(`${BUGS_PATH}?assigneeId=${SEOYEON.userId}&filter=all`);

    await assignee.click();
    await screen.getByRole('option', { name: '담당: 전체' }).click();
    await expect.poll(lastList).toBe(`${BUGS_PATH}?filter=all`);
    expect(calls.map((call) => call.path)).not.toContain(
      `${BUGS_PATH}/assignee-options`,
    );
  });
});
