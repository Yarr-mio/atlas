import type {
  DeviceSession,
  Identity,
  MyAgentGrantSummary,
  WorkspaceSummary,
} from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { ConnectedAppsView } from '@/features/account-settings/components/ConnectedAppsView';
import { CreatePatDialog } from '@/features/account-settings/components/CreatePatDialog';
import { DevicesView } from '@/features/account-settings/components/DevicesView';
import { LoginMethodsView } from '@/features/account-settings/components/LoginMethodsView';
import { PatIssuedDialog } from '@/features/account-settings/components/PatIssuedDialog';
import { PatView } from '@/features/account-settings/components/PatView';

const GOOGLE: Identity = {
  id: '0193a000-0000-7000-8000-000000000001',
  provider: 'google',
  email: 'minseok@example.com',
  emailVerified: true,
};
const GITHUB: Identity = {
  id: '0193a000-0000-7000-8000-000000000002',
  provider: 'github',
  email: 'ms@work.example.com',
  emailVerified: true,
};

describe('K01 로그인 방법', () => {
  it('하나뿐이면 해제할 수 없고, 없는 수단은 연결하기를 보여 준다', async () => {
    const screen = await render(
      <LoginMethodsView
        identities={[GOOGLE]}
        accountEmail={GOOGLE.email}
        onUnlink={vi.fn()}
        onChangeEmail={vi.fn()}
      />,
    );
    await expect
      .element(screen.getByRole('button', { name: '해제' }))
      .toBeDisabled();
    await expect.element(screen.getByText('인증됨')).toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: '연결하기' }))
      .toHaveAttribute('href', '/api/auth/github/link');
  });

  it('둘이면 해제하고, 계정 이메일을 인증된 이메일 중에서 고른다', async () => {
    const onUnlink = vi.fn();
    const onChangeEmail = vi.fn();
    const screen = await render(
      <LoginMethodsView
        identities={[GOOGLE, GITHUB]}
        accountEmail={GOOGLE.email}
        message="이 로그인 수단은 이미 다른 계정에 연결돼 있어 연결하지 않았습니다."
        onUnlink={onUnlink}
        onChangeEmail={onChangeEmail}
      />,
    );
    await screen.getByRole('button', { name: '해제' }).nth(1).click();
    expect(onUnlink).toHaveBeenCalledWith(GITHUB.id);
    await screen.getByRole('combobox', { name: '계정 이메일' }).click();
    await screen.getByRole('option', { name: GITHUB.email }).click();
    expect(onChangeEmail).toHaveBeenCalledWith(GITHUB.email);
    await expect.element(screen.getByRole('alert')).toBeVisible();
  });
});

describe('K01 로그인 수단 순서', () => {
  it('연결 여부와 관계없이 Google → GitHub → 이메일 순서다', async () => {
    const email: Identity = {
      id: '0193a000-0000-7000-8000-000000000003',
      provider: 'email',
      email: 'minseok@example.com',
      emailVerified: true,
    };
    const screen = await render(
      <LoginMethodsView
        identities={[email, GITHUB]}
        accountEmail={email.email}
        onUnlink={vi.fn()}
        onChangeEmail={vi.fn()}
      />,
    );
    const rows = screen.getByRole('listitem').elements();
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Google'),
      expect.stringContaining('GitHub'),
      expect.stringContaining('이메일'),
    ]);
  });
});

describe('F03 로그인 기기', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const sessions: DeviceSession[] = [
    {
      id: '0193a000-0000-7000-8000-000000000010',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36',
      lastSeenAt: '2026-12-10T12:00:00Z',
      createdAt: '2026-12-01T12:00:00Z',
      current: true,
    },
    {
      id: '0193a000-0000-7000-8000-000000000011',
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Version/17.5 Safari/605.1.15',
      lastSeenAt: '2026-12-07T12:00:00Z',
      createdAt: '2026-12-01T12:00:00Z',
      current: false,
    },
  ];

  it('이 기기는 배지만, 다른 기기는 로그아웃할 수 있다', async () => {
    const onRevoke = vi.fn();
    const onRevokeOthers = vi.fn();
    const screen = await render(
      <DevicesView
        sessions={sessions}
        now={now}
        onRevoke={onRevoke}
        onRevokeOthers={onRevokeOthers}
      />,
    );
    await expect.element(screen.getByText('이 기기')).toBeVisible();
    await expect.element(screen.getByText('Safari · macOS')).toBeVisible();
    await expect.element(screen.getByText('3일 전')).toBeVisible();
    const logout = screen.getByRole('button', {
      name: '로그아웃',
      exact: true,
    });
    await logout.click();
    expect(onRevoke).toHaveBeenCalledWith(sessions[1]?.id);
    await screen
      .getByRole('button', { name: '다른 모든 기기에서 로그아웃' })
      .click();
    expect(onRevokeOthers).toHaveBeenCalledOnce();
  });
});

describe('F01 연결된 앱 · F02 PAT · H02/H03 모달', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  const workspace: WorkspaceSummary = {
    id: '0193a000-0000-7000-8000-000000000020',
    slug: 'polaris',
    name: 'Polaris',
    role: 'owner',
  };
  const oauthGrant: MyAgentGrantSummary = {
    id: '0193a000-0000-7000-8000-000000000030',
    grantType: 'oauth',
    name: 'Claude Code',
    clientName: 'Claude Code',
    scopes: ['read', 'qa:write'],
    projectIds: [],
    expiresAt: '2027-01-23T12:00:00Z',
    lastUsedAt: '2026-12-23T11:55:00Z',
    createdAt: '2026-12-23T10:00:00Z',
    workspace: { id: workspace.id, slug: workspace.slug, name: workspace.name },
    projects: [],
  };
  const patGrant: MyAgentGrantSummary = {
    ...oauthGrant,
    id: '0193a000-0000-7000-8000-000000000031',
    grantType: 'pat',
    name: 'CI CLI',
    clientName: 'PAT',
  };

  it('연결된 앱 목록 · 가이드 카드 · 연결 해제를 렌더링한다', async () => {
    const onRevoke = vi.fn();
    const onOpenPat = vi.fn();
    const screen = await render(
      <ConnectedAppsView
        grants={[oauthGrant]}
        now={now}
        onRevoke={onRevoke}
        onOpenPat={onOpenPat}
      />,
    );
    await expect
      .element(screen.getByText('AI 에이전트 연결하기'))
      .toBeVisible();
    await screen.getByRole('tab', { name: 'Cursor' }).click();
    const cursorLink = screen.getByRole('link', { name: 'Cursor에 바로 추가' });
    await expect.element(cursorLink).toBeVisible();
    expect(cursorLink.element().getAttribute('href')).toContain(
      'cursor://anysphere.cursor-deeplink/mcp/install',
    );
    await screen.getByRole('tab', { name: 'ChatGPT · 기타' }).click();
    await expect
      .element(screen.getByText(/OAuth 2\.1 자동 탐색/))
      .toBeVisible();
    await screen.getByRole('button', { name: /고급 \(PAT\)에서 발급/ }).click();
    expect(onOpenPat).toHaveBeenCalledOnce();
    await expect
      .element(screen.getByRole('cell', { name: 'Claude Code' }))
      .toBeVisible();
    await expect.element(screen.getByText('Polaris · 전체')).toBeVisible();
    await expect.element(screen.getByText('QA 쓰기')).toBeVisible();
    await screen.getByRole('button', { name: '연결 해제' }).click();
    expect(onRevoke).toHaveBeenCalledWith(oauthGrant.id);
  });

  it('PAT 목록과 폐기를 렌더링한다', async () => {
    const onRevoke = vi.fn();
    const onCreateClick = vi.fn();
    const patScreen = await render(
      <PatView
        grants={[patGrant]}
        now={now}
        onCreateClick={onCreateClick}
        onRevoke={onRevoke}
      />,
    );
    await expect.element(patScreen.getByText('CI CLI')).toBeVisible();
    await patScreen.getByRole('button', { name: '토큰 만들기' }).click();
    expect(onCreateClick).toHaveBeenCalledOnce();
    await patScreen.getByRole('button', { name: '폐기' }).click();
    expect(onRevoke).toHaveBeenCalledWith(patGrant.id);
  });

  it('H02 토큰 만들기 모달에서 QA 쓰기 포함 스코프를 선택한다', async () => {
    const onSubmit = vi.fn();
    const dialogScreen = await render(
      <CreatePatDialog
        open
        workspaces={[workspace]}
        projects={[]}
        selectedWs="polaris"
        onWsChange={vi.fn()}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
    await dialogScreen.getByLabelText('토큰 이름').fill('Local Agent');
    await dialogScreen.getByText('QA 쓰기').click();
    await dialogScreen.getByRole('button', { name: '발급' }).click();
    expect(onSubmit).toHaveBeenCalledWith('polaris', {
      name: 'Local Agent',
      scopes: ['read', 'qa:write'],
      projectIds: [],
      expiresInDays: 90,
    });
  });

  it('H03 발급 완료 모달이 1회 표시 경고와 MCP JSON 복사 블록을 보여 준다', async () => {
    const issuedScreen = await render(
      <PatIssuedDialog
        open
        tokenName="Local Agent"
        token="pat_secret_once"
        serverUrl="https://atlas.example.com/mcp"
        onClose={vi.fn()}
      />,
    );
    await expect
      .element(issuedScreen.getByText('pat_secret_once'))
      .toBeVisible();
    await expect
      .element(issuedScreen.getByText(/다시 표시되지 않습니다/))
      .toBeVisible();
    await expect
      .element(issuedScreen.getByText(/Bearer pat_secret_once/))
      .toBeVisible();
    await expect
      .element(issuedScreen.getByRole('button', { name: '설정 복사' }))
      .toBeVisible();
  });
});
