import type { Member, PlanningApprover, Project } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { stubShellApi } from '@/shared/testing/fake-shell';
import {
  type ApiCall,
  type ApiReply,
  HttpMethod,
} from '@/shared/testing/stub-api';
import { OWNER_SHELL, renderAt } from '@/routes/testing/render-route';

const CREATED = 201;
const CONFLICT = 409;
const NO_CONTENT = 204;
const TEAM = '/workspaces/polaris/projects';
const MEMBERS = '/workspaces/polaris/members';
const APPROVERS = `${TEAM}/ATLAS/planning-approvers`;

function member(name: string): Member {
  return {
    userId: crypto.randomUUID(),
    name,
    email: `${crypto.randomUUID()}@example.com`,
    avatarUrl: null,
    role: 'member',
  };
}

/** F08 승인자 API: 팀원 목록과 승인자 목록을 메모리에 둔다 */
function approverApi(members: Member[]) {
  const approvers: PlanningApprover[] = [];
  return (call: ApiCall): ApiReply | undefined => {
    if (call.path === MEMBERS) {
      return { body: { items: members } };
    }
    if (call.path === APPROVERS) {
      return { body: { items: approvers } };
    }
    if (!call.path.startsWith(`${APPROVERS}/`)) {
      return undefined;
    }
    const userId = call.path.slice(APPROVERS.length + 1);
    const found = members.find((item) => item.userId === userId);
    const index = approvers.findIndex(({ id }) => id === userId);
    if (call.method === HttpMethod.Put && found && index < 0) {
      approvers.push({ id: found.userId, name: found.name });
    }
    if (call.method === HttpMethod.Delete && index >= 0) {
      approvers.splice(index, 1);
    }
    return { status: NO_CONTENT };
  };
}

/** 읽기는 fakeProjects, 만들기 · 고치기 · 지우기는 store를 바꾼다 */
function projectApi(
  takenKeys: string[] = [],
  extra: (call: ApiCall) => ApiReply | undefined = () => undefined,
) {
  const store = fakeProjects();
  const read = readProjects(store);
  const team = (): Project[] => store.get('polaris') ?? [];
  const keyOf = (call: ApiCall) => call.path.slice(TEAM.length + 1);

  const write = (call: ApiCall): ApiReply | undefined => {
    if (call.method === HttpMethod.Post) {
      const input = call.body as { name: string; key: string };
      if (takenKeys.includes(input.key)) {
        return {
          status: CONFLICT,
          body: {
            code: 'project.key_taken',
            detail: '이 팀에서 이미 쓰는 키입니다.',
          },
        };
      }
      const created: Project = {
        ...input,
        id: crypto.randomUUID(),
        agentDirectEdit: false,
        agentPlanningWritePolicy: 'propose_edits',
        createdAt: '2026-12-10T00:00:00.000Z',
      };
      store.set('polaris', [...team(), created]);
      return { status: CREATED, body: created };
    }
    if (call.method === HttpMethod.Patch) {
      const patch = call.body as Partial<Project>;
      const updated = team().map((item) =>
        item.key === keyOf(call) ? { ...item, ...patch } : item,
      );
      store.set('polaris', updated);
      return { body: updated.find((item) => item.key === keyOf(call)) };
    }
    if (call.method === HttpMethod.Delete) {
      store.set(
        'polaris',
        team().filter((item) => item.key !== keyOf(call)),
      );
      return { status: NO_CONTENT };
    }
    return undefined;
  };

  return stubShellApi(
    OWNER_SHELL,
    (call) => extra(call) ?? write(call) ?? read(call),
  );
}

function pathname(router: { state: { location: { pathname: string } } }) {
  return router.state.location.pathname;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('A05 프로젝트 만들기', () => {
  it('만들면 그 프로젝트의 기획 PRD로 가고 기획 문서 다섯 개가 보인다 (AC-PE-01)', async () => {
    const calls = projectApi();
    const { screen, router } = await renderAt('/w/polaris/projects/new');

    await screen.getByRole('textbox', { name: '이름' }).fill('새 서비스');
    await screen.getByRole('textbox', { name: '키' }).fill('new-1');
    await expect
      .element(screen.getByRole('textbox', { name: '키' }))
      .toHaveValue('NEW1');
    await expect.element(screen.getByText('NEW1-1')).toBeVisible();
    await screen.getByRole('button', { name: '만들기' }).click();

    await expect
      .poll(() => pathname(router))
      .toBe('/w/polaris/p/NEW1/planning/prd');
    const list = screen.getByRole('navigation', { name: '영역 목록' });
    await expect
      .element(list.getByRole('link', { name: '화면 설계' }))
      .toBeVisible();
    expect(list.getByRole('link').all()).toHaveLength(5);
    expect(list.getByRole('button').all()).toHaveLength(0);
    expect(calls.find((call) => call.method === HttpMethod.Post)?.body).toEqual(
      {
        name: '새 서비스',
        key: 'NEW1',
      },
    );
  });

  it('키 형식이 틀리면 만들 수 없고, 겹치면 서버 문구를 보인다', async () => {
    projectApi(['ATLAS2']);
    const { screen } = await renderAt('/w/polaris/projects/new');
    await screen.getByRole('textbox', { name: '이름' }).fill('아틀라스');
    await screen.getByRole('textbox', { name: '키' }).fill('A');
    await expect
      .element(screen.getByRole('button', { name: '만들기' }))
      .toBeDisabled();

    await screen.getByRole('textbox', { name: '키' }).fill('ATLAS2');
    await screen.getByRole('button', { name: '만들기' }).click();
    await expect
      .element(screen.getByText('이 팀에서 이미 쓰는 키입니다.'))
      .toBeVisible();
  });
});

describe('B01 프로젝트 목록', () => {
  it('팀의 프로젝트 카드와 개수를 보이고 카드를 누르면 그 프로젝트로 간다', async () => {
    projectApi();
    const { screen, router } = await renderAt('/w/polaris/projects');
    await expect.element(screen.getByText('Polaris 팀 · 3개')).toBeVisible();
    await screen.getByRole('link', { name: /mio app/ }).click();
    await expect
      .poll(() => pathname(router))
      .toBe('/w/polaris/p/MIO/planning/prd');
  });
});

describe('F08 프로젝트 설정 · 일반', () => {
  it('이름을 저장하고 키는 읽기만 한다', async () => {
    const calls = projectApi();
    const { screen } = await renderAt('/w/polaris/p/ATLAS/settings');
    const name = screen.getByRole('textbox', { name: '프로젝트 이름' });
    await expect.element(name).toHaveValue('Polaris Atlas');
    await expect
      .element(screen.getByRole('textbox', { name: '키' }))
      .toBeDisabled();

    await name.fill('Atlas 2');
    await screen.getByRole('button', { name: '저장' }).click();
    await expect
      .element(screen.getByRole('button', { name: '저장' }))
      .toBeDisabled();
    expect(
      calls.find((call) => call.method === HttpMethod.Patch)?.body,
    ).toEqual({
      name: 'Atlas 2',
    });
  });

  it('에이전트 기획 문서 반영 정책을 바꾼다', async () => {
    const calls = projectApi();
    const { screen } = await renderAt('/w/polaris/p/ATLAS/settings');
    const defaultOption = screen.getByRole('radio', { name: '수정만 제안' });
    const directAllOption = screen.getByRole('radio', {
      name: '모두 바로 반영',
    });
    await expect.element(defaultOption).toHaveAttribute('aria-checked', 'true');
    await directAllOption.click();
    await expect
      .element(directAllOption)
      .toHaveAttribute('aria-checked', 'true');
    expect(
      calls.find((call) => call.method === HttpMethod.Patch)?.body,
    ).toEqual({
      agentPlanningWritePolicy: 'direct_all',
    });
  });

  it('기획 문서 승인자를 팀원 중에서 지정하고 뺀다(CD-31)', async () => {
    const approver = member('하늘');
    const calls = projectApi([], approverApi([approver, member('지은')]));
    const { screen } = await renderAt('/w/polaris/p/ATLAS/settings');
    await expect
      .element(screen.getByText(/아직 승인자가 없습니다/))
      .toBeVisible();

    await screen.getByRole('button', { name: '승인자 추가' }).click();
    await screen.getByRole('menuitem', { name: '하늘' }).click();
    const list = screen.getByRole('list', { name: '기획 문서 승인자' });
    await expect.element(list.getByText('하늘')).toBeVisible();
    expect(
      calls.some(
        (call) =>
          call.method === HttpMethod.Put &&
          call.path === `${APPROVERS}/${approver.userId}`,
      ),
    ).toBe(true);

    await screen.getByRole('button', { name: '승인자 추가' }).click();
    await expect
      .element(screen.getByRole('menuitem', { name: '하늘' }))
      .not.toBeInTheDocument();
    await screen.getByRole('menuitem', { name: '지은' }).click();
    await expect.element(list.getByText('지은')).toBeVisible();

    await screen.getByRole('button', { name: '하늘 승인자에서 빼기' }).click();
    await expect.element(list.getByText('하늘')).not.toBeInTheDocument();
    expect(calls.some((call) => call.method === HttpMethod.Delete)).toBe(true);
  });

  it('확인 창을 거쳐 삭제하면 프로젝트 목록으로 가고 사이드바가 그 프로젝트를 잊는다', async () => {
    const calls = projectApi();
    const { screen, router } = await renderAt('/w/polaris/p/ATLAS/settings');
    await screen.getByRole('button', { name: '프로젝트 삭제…' }).click();
    const dialog = screen.getByRole('dialog');
    await expect.element(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '삭제' }).click();

    await expect.poll(() => pathname(router)).toBe('/w/polaris/projects');
    await expect
      .element(screen.getByRole('link', { name: /Polaris Atlas/ }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('link', { name: '프로젝트 설정' }))
      .not.toBeInTheDocument();
    expect(calls.some((call) => call.method === HttpMethod.Delete)).toBe(true);
  });
});
