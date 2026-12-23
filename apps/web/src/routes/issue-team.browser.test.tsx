import type { IssueDetail, TeamStatus, TeamStatusIssue } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeIssues, replyIssues } from '@/shared/testing/fake-issues';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import type { ApiCall } from '@/shared/testing/stub-api';
import { useViewport } from '@/shared/testing/viewport';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const PROJECT_PATH = '/w/polaris/p/ATLAS';
const TEAM_STATUS_PATH = '/workspaces/polaris/projects/ATLAS/issues/team';
const TEAM_PATH = '/workspaces/polaris';
const TEAM = {
  id: '0193a000-0000-7000-8000-0000000000aa',
  slug: 'polaris',
  name: 'Polaris 팀',
  role: 'owner' as const,
};
const MINSEOK = {
  userId: '0193a000-0000-7000-8000-0000000000e1',
  name: '민석',
};
const JUNHO = { userId: '0193a000-0000-7000-8000-0000000000e2', name: '준호' };
const SEOYEON = {
  userId: '0193a000-0000-7000-8000-0000000000e3',
  name: '서연',
};
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

function teamIssue(
  number: number,
  title: string,
  patch: Partial<TeamStatusIssue>,
): TeamStatusIssue {
  const at = new Date(Date.now() - DAY_MS).toISOString();
  return {
    id: crypto.randomUUID(),
    number,
    key: `ATLAS-${number}`,
    title,
    status: 'in_progress',
    blocked: false,
    blockedReason: null,
    priority: 'medium',
    rank: `a${number}`,
    version: 1,
    parent: null,
    assignees: [],
    labels: [],
    claim: null,
    stale: false,
    lastUpdate: null,
    statusChangedAt: at,
    updatedAt: at,
    lastUpdateViaAgent: false,
    pullRequests: [],
    ...patch,
  };
}

function fakeTeam(): TeamStatus {
  const chat = teamIssue(21, '채팅 API 재연결', {
    assignees: [MINSEOK, JUNHO],
    lastUpdate: {
      kind: 'progress',
      summary: '재연결 처리 중',
      createdAt: new Date(Date.now() - 12 * MINUTE_MS).toISOString(),
      actor: MINSEOK,
    },
    lastUpdateViaAgent: true,
  });
  const sse = teamIssue(19, 'SSE 무효화', { assignees: [JUNHO], stale: true });
  const review = teamIssue(18, '문서 투영 파이프라인', {
    status: 'in_review',
    assignees: [MINSEOK],
    pullRequests: [{ url: 'https://github.com/org/web/pull/40', number: 40 }],
  });
  const orphan = teamIssue(25, '담당 없는 일', {});
  return {
    members: [
      { user: MINSEOK, issues: [chat, review] },
      { user: SEOYEON, issues: [] },
      { user: JUNHO, issues: [sse, chat] },
    ],
    unassigned: [orphan],
  };
}

function detailOf(issue: TeamStatusIssue): IssueDetail {
  const { lastUpdateViaAgent: _via, pullRequests: _prs, ...summary } = issue;
  return {
    ...summary,
    bodyMd: '',
    children: [],
    createdBy: MINSEOK,
    createdAt: issue.updatedAt,
  };
}

function stubTeam(team: TeamStatus) {
  const issues = fakeIssues();
  issues.members = [MINSEOK, JUNHO, SEOYEON].map(({ userId, name }) => ({
    id: userId,
    name,
    email: 'member@example.com',
  }));
  issues.issues.push(
    ...team.members.flatMap((member) => member.issues).map(detailOf),
  );
  const projects = readProjects(fakeProjects());
  const shell = {
    ...OWNER_SHELL,
    me: { ...OWNER_SHELL.me, id: MINSEOK.userId },
  };
  stubShellApi(shell, (call: ApiCall) => {
    if (call.path === TEAM_PATH) {
      return { body: TEAM };
    }
    if (call.path === TEAM_STATUS_PATH) {
      return { body: team };
    }
    return replyIssues(issues, call) ?? projects(call);
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('팀 현황(E03)', () => {
  useViewport({ width: 1280, height: 800 });

  it('사람마다 진행 중 이슈 · 마지막 기록 · 멈춤 · PR을 보이고, 이슈를 누르면 실제 상세 화면이 열린다', async () => {
    stubTeam(fakeTeam());
    const { screen, router } = await renderAt(`${PROJECT_PATH}/issues/team`);
    await expect
      .element(screen.getByRole('heading', { name: '팀 현황', level: 1 }))
      .toBeVisible();

    const minseok = screen.getByRole('region', { name: '민석' });
    await expect.element(minseok.getByText('채팅 API 재연결')).toBeVisible();
    await expect
      .element(minseok.getByText('“재연결 처리 중” · 12분 전'))
      .toBeVisible();
    await expect.element(minseok.getByText('via')).toBeVisible();
    await expect
      .element(minseok.getByRole('link', { name: 'PR #40' }))
      .toBeVisible();

    const junho = screen.getByRole('region', { name: '준호' });
    await expect.element(junho.getByText('채팅 API 재연결')).toBeVisible();
    await expect
      .element(junho.getByText('멈춤', { exact: true }))
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole('region', { name: '서연' })
          .getByText('진행 중인 이슈가 없습니다.'),
      )
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole('region', { name: '담당 없음' })
          .getByText('담당 없는 일'),
      )
      .toBeVisible();

    await junho.getByRole('link', { name: /ATLAS-19/ }).click();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${PROJECT_PATH}/issues/ATLAS-19`);
    await expect
      .element(screen.getByRole('heading', { name: 'SSE 무효화', level: 1 }))
      .toBeVisible();
  });

  it('담당 · 정렬을 고르면 주소에 남고, 그 주소로 다시 열어도 그대로다', async () => {
    stubTeam(fakeTeam());
    const first = await renderAt(`${PROJECT_PATH}/issues/team`);
    const { screen } = first;
    const cards = () =>
      screen
        .getByRole('main')
        .getByRole('region')
        .elements()
        .map((card) => card.getAttribute('aria-label'))
        .filter((name) => name !== null);
    await expect.poll(cards).toEqual(['민석', '준호', '서연', '담당 없음']);

    await screen.getByRole('combobox', { name: '정렬' }).click();
    await screen.getByRole('option', { name: '정렬: 이름순' }).click();
    await expect.poll(cards).toEqual(['민석', '서연', '준호', '담당 없음']);

    await screen.getByRole('button', { name: '담당: 전체' }).click();
    const people = screen.getByRole('dialog', { name: '담당', exact: true });
    await people.getByRole('checkbox', { name: '민석 (나)' }).click();
    await people.getByRole('checkbox', { name: '준호' }).click();
    await expect.poll(cards).toEqual(['민석', '준호']);
    await people.getByRole('checkbox', { name: '담당 없음' }).click();
    await expect.poll(cards).toEqual(['민석', '준호', '담당 없음']);
    expect(first.router.state.location.search).toEqual({
      assignee: ['me', JUNHO.userId, 'none'],
      sort: 'name',
    });

    const { href } = first.router.state.location;
    await screen.unmount();
    const again = await renderAt(href);
    await expect
      .element(again.screen.getByRole('button', { name: '담당: 나 외 2' }))
      .toBeVisible();
    await expect
      .element(again.screen.getByRole('combobox', { name: '정렬' }))
      .toHaveTextContent('정렬: 이름순');
  });
});
