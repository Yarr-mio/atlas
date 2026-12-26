import type { CreatedAgentGrant } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpStatus } from '@/shared/api-client';
import { renderAt } from '@/routes/testing/render-route';
import { fakeProjects, readProjects } from '@/shared/testing/fake-projects';
import { type FakeShell, stubShellApi } from '@/shared/testing/fake-shell';
import { HttpMethod } from '@/shared/testing/stub-api';

const PAT_TAB = '/me/settings?tab=pat';
const PROJECT_PATH = '/w/polaris/p/ATLAS';
const GRANTS_PATH = '/me/agent-grants';
const CREATE_PATH = '/workspaces/side/agent-grants';
const TOKEN = 'pat_test_once';

const SHELL: FakeShell = {
  me: { name: '민석', email: 'minseok@example.com' },
  workspaces: [
    { slug: 'polaris', name: 'Polaris 팀', role: 'owner' },
    { slug: 'side', name: 'Side 팀', role: 'member' },
  ],
};

const CREATED: CreatedAgentGrant = {
  token: TOKEN,
  grant: {
    id: '0193a000-0000-7000-8000-000000000001',
    grantType: 'pat',
    name: '읽기 토큰',
    clientName: null,
    scopes: ['read'],
    projectIds: [],
    expiresAt: '2027-03-26T00:00:00.000Z',
    lastUsedAt: null,
    createdAt: '2026-12-26T00:00:00.000Z',
  },
};

/** 실제 서버처럼 없는 주소에는 404로 답한다 */
function stubPatApi() {
  const projects = readProjects(fakeProjects());
  return stubShellApi(SHELL, (call) => {
    if (call.path === GRANTS_PATH) {
      return { body: { items: [] } };
    }
    if (call.path === CREATE_PATH && call.method === HttpMethod.Post) {
      return { body: CREATED };
    }
    if (call.path.startsWith('/me/')) {
      return {
        status: HttpStatus.NotFound,
        body: { code: 'request.not_found' },
      };
    }
    return projects(call);
  });
}

async function openCreateDialog() {
  const view = await renderAt(PAT_TAB);
  await view.screen.getByRole('button', { name: '토큰 만들기' }).click();
  await expect.element(view.screen.getByRole('dialog')).toBeVisible();
  return view;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('F02 개인 토큰 발급 (앱 틀 안)', () => {
  it('팀을 골라 읽기 전용 토큰을 발급하면 JSON · Codex TOML 설정이 나온다', async () => {
    const calls = stubPatApi();
    const { screen } = await openCreateDialog();
    const team = screen.getByRole('combobox', { name: '팀' });
    await expect.element(team).toHaveTextContent('Polaris 팀');
    await team.click();
    await screen.getByRole('option', { name: 'Side 팀' }).click();
    await screen.getByRole('textbox', { name: '토큰 이름' }).fill('읽기 토큰');
    await screen.getByRole('button', { name: '발급', exact: true }).click();

    const issued = screen.getByRole('dialog', { name: '토큰 발급 완료' });
    await expect.element(issued).toBeVisible();
    await expect
      .element(issued)
      .toMatchTextContent(/"mcpServers".*Bearer pat_test_once/);
    await issued.getByRole('tab', { name: /TOML/ }).click();
    await expect
      .element(issued)
      .toMatchTextContent(/\[mcp_servers\.polaris-atlas\]/);
    expect(calls.find((call) => call.path === CREATE_PATH)?.body).toEqual({
      name: '읽기 토큰',
      scopes: ['read'],
      projectIds: [],
      expiresInDays: 90,
    });
  });

  it('고른 팀의 프로젝트만 골라 범위를 좁힐 수 있다', async () => {
    stubPatApi();
    const { screen } = await openCreateDialog();
    await screen.getByRole('checkbox', { name: '모든 프로젝트' }).click();
    await expect
      .element(screen.getByRole('checkbox', { name: /ATLAS/ }))
      .toBeVisible();
    await screen.getByRole('combobox', { name: '팀' }).click();
    await screen.getByRole('option', { name: 'Side 팀' }).click();
    await screen.getByRole('checkbox', { name: '모든 프로젝트' }).click();
    await expect
      .element(screen.getByRole('checkbox', { name: /TOY/ }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('checkbox', { name: /ATLAS/ }))
      .not.toBeInTheDocument();
  });

  it('발급 창을 여닫아도 사이드바의 팀 · 프로젝트 목록이 그대로다', async () => {
    stubPatApi();
    const { screen, router } = await openCreateDialog();
    await screen.getByRole('checkbox', { name: '모든 프로젝트' }).click();
    await expect
      .element(screen.getByRole('checkbox', { name: /ATLAS/ }))
      .toBeVisible();
    await screen.getByRole('button', { name: '취소' }).click();

    await router.navigate({ href: `${PROJECT_PATH}/docs` });
    await screen.getByRole('button', { name: 'ATLAS' }).click();
    await expect
      .element(screen.getByRole('menuitemradio', { name: /MIO/ }))
      .toBeVisible();
    await screen.getByRole('menuitemradio', { name: /ATLAS/ }).click();
    await screen.getByRole('button', { name: /Polaris 팀/ }).click();
    await expect
      .element(screen.getByRole('menuitemradio', { name: /Side 팀/ }))
      .toBeVisible();
  });
});
