import type { EmailInvite, InviteLink, Member } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { AgentGuideEditor } from '@/features/workspace-settings/AgentGuideSection';
import { CreateTeamForm } from '@/features/workspace-settings/CreateTeamPage';
import { InvitesView } from '@/features/workspace-settings/InvitesSection';
import { MembersSection } from '@/features/workspace-settings/MembersSection';
import { MembersTable } from '@/features/workspace-settings/MembersTable';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';

const OWNER: Member = {
  userId: '0193a000-0000-7000-8000-000000000001',
  name: '민석',
  email: 'minseok@example.com',
  avatarUrl: null,
  role: 'owner',
};
const MEMBER: Member = {
  userId: '0193a000-0000-7000-8000-000000000002',
  name: '준호',
  email: 'junho@example.com',
  avatarUrl: null,
  role: 'member',
};

const NO_CONTENT = 204;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('F04 멤버', () => {
  it('owner 줄 메뉴는 항목이 모두 비활성이고, 다른 멤버의 역할을 바꾸거나 내보낸다', async () => {
    const onChangeRole = vi.fn();
    const onRemove = vi.fn();
    const screen = await render(
      <MembersTable
        members={[OWNER, MEMBER]}
        manageable
        onChangeRole={onChangeRole}
        onRemove={onRemove}
      />,
    );
    await screen.getByRole('button', { name: '민석 관리' }).click();
    await expect
      .element(screen.getByRole('menuitemradio', { name: 'admin' }))
      .toBeDisabled();
    await expect
      .element(screen.getByRole('menuitem', { name: '팀에서 내보내기' }))
      .toBeDisabled();
    await userEvent.keyboard('{Escape}');

    await screen.getByRole('button', { name: '준호 관리' }).click();
    await screen.getByRole('menuitemradio', { name: 'admin' }).click();
    expect(onChangeRole).toHaveBeenCalledWith(MEMBER.userId, 'admin');

    await screen.getByRole('button', { name: '준호 관리' }).click();
    await screen.getByRole('menuitem', { name: '팀에서 내보내기' }).click();
    expect(onRemove).toHaveBeenCalledWith(MEMBER);
  });

  it('내보내기는 확인 창을 거친다', async () => {
    const calls = stubApi((call) =>
      call.method === HttpMethod.Delete
        ? { status: NO_CONTENT }
        : { body: { items: [OWNER, MEMBER] } },
    );
    const screen = await render(<MembersSection ws="polaris" manageable />);
    await screen.getByRole('button', { name: '준호 관리' }).click();
    await screen.getByRole('menuitem', { name: '팀에서 내보내기' }).click();

    const dialog = screen.getByRole('dialog', {
      name: '준호님을 팀에서 내보낼까요?',
    });
    await expect.element(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '취소' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(calls.some((call) => call.method === HttpMethod.Delete)).toBe(false);

    await screen.getByRole('button', { name: '준호 관리' }).click();
    await screen.getByRole('menuitem', { name: '팀에서 내보내기' }).click();
    await dialog.getByRole('button', { name: '내보내기' }).click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(calls.filter((call) => call.method === HttpMethod.Delete)).toEqual([
      {
        method: HttpMethod.Delete,
        path: `/workspaces/polaris/members/${MEMBER.userId}`,
        body: undefined,
      },
    ]);
  });

  it('권한이 없으면 표만 보인다', async () => {
    const screen = await render(
      <MembersTable
        members={[OWNER, MEMBER]}
        manageable={false}
        onChangeRole={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    await expect.element(screen.getByText('junho@example.com')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '준호 관리' }))
      .not.toBeInTheDocument();
  });
});

describe('F05 초대', () => {
  const now = new Date('2026-12-10T09:00:00');
  const email: EmailInvite = {
    id: '0193a000-0000-7000-8000-000000000010',
    email: 'partner@example.com',
    role: 'member',
    invitedBy: '민석',
    expiresAt: '2026-12-16T12:00:00',
  };
  const link: InviteLink = {
    id: '0193a000-0000-7000-8000-000000000011',
    role: 'member',
    useCount: 3,
    maxUses: 10,
    expiresAt: '2026-12-15T12:00:00',
  };

  it('대기 중 초대를 다시 보내고, 링크를 끈다', async () => {
    const onResend = vi.fn();
    const onRevoke = vi.fn();
    const screen = await render(
      <InvitesView
        emails={[email]}
        links={[link]}
        now={now}
        onResend={onResend}
        onRevoke={onRevoke}
        onCreateLink={vi.fn()}
      />,
    );
    await expect.element(screen.getByText('6일 후')).toBeVisible();
    await expect.element(screen.getByText('3 / 10')).toBeVisible();
    await screen.getByRole('button', { name: '다시 보내기' }).click();
    expect(onResend).toHaveBeenCalledWith(email.id);
    await screen.getByRole('button', { name: '끄기' }).click();
    expect(onRevoke).toHaveBeenCalledWith(link.id);
  });
});

describe('F06 에이전트 지침', () => {
  it('팀원은 읽기만 한다', async () => {
    const screen = await render(
      <AgentGuideEditor
        saved="## 작업 시작"
        editable={false}
        onSave={vi.fn()}
      />,
    );
    const editor = screen.getByRole('textbox', { name: '에이전트 지침' });
    await expect.element(editor).toHaveAttribute('readonly');
    expect(getComputedStyle(editor.element()).fontFamily).toMatch(
      /^"JetBrains Mono"/,
    );
    await expect
      .element(screen.getByRole('button', { name: '저장' }))
      .not.toBeInTheDocument();
  });

  it('바꾸면 저장 · 변경 취소가 켜진다', async () => {
    const onSave = vi.fn();
    const screen = await render(
      <AgentGuideEditor saved="" editable onSave={onSave} />,
    );
    await expect
      .element(screen.getByRole('button', { name: '저장' }))
      .toBeDisabled();
    await screen.getByRole('textbox', { name: '에이전트 지침' }).fill('# 지침');
    await screen.getByRole('button', { name: '저장' }).click();
    expect(onSave).toHaveBeenCalledWith('# 지침');
    await expect.element(screen.getByText('4 / 8,000자')).toBeVisible();
  });
});

describe('A04 팀 만들기', () => {
  it('이름에서 주소를 제안하고, 그대로 만든다', async () => {
    const onSubmit = vi.fn();
    const screen = await render(<CreateTeamForm onSubmit={onSubmit} />);
    await screen.getByRole('textbox', { name: '이름' }).fill('Polaris 팀');
    await expect
      .element(screen.getByRole('textbox', { name: '주소' }))
      .toHaveValue('polaris');
    await screen.getByRole('button', { name: '만들기' }).click();
    expect(onSubmit).toHaveBeenCalledWith('Polaris 팀', 'polaris');
  });
});
