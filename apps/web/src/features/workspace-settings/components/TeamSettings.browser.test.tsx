import type {
  AuditEntry,
  EmailInvite,
  InviteLink,
  Member,
} from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Locator, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { AgentGuideEditor } from '@/features/workspace-settings/components/AgentGuideSection';
import { AuditSection } from '@/features/workspace-settings/components/AuditSection';
import { CreateTeamForm } from '@/features/workspace-settings/components/CreateTeamPage';
import { InvitesView } from '@/features/workspace-settings/components/InvitesSection';
import { MembersSection } from '@/features/workspace-settings/components/MembersSection';
import { MembersTable } from '@/features/workspace-settings/components/MembersTable';
import { renderWithQuery } from '@/shared/testing/render-with-query';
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
    const screen = await renderWithQuery(
      <MembersSection ws="polaris" manageable />,
    );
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
    url: 'https://atlas.example/invite/token',
  };

  it('대기 중 초대를 다시 보내고, 링크를 복사하고 끈다', async () => {
    const onResend = vi.fn();
    const onRevoke = vi.fn();
    const onCopy = vi.fn();
    const screen = await render(
      <InvitesView
        emails={[email]}
        links={[link]}
        now={now}
        onResend={onResend}
        onRevoke={onRevoke}
        onCopy={onCopy}
        onCreateLink={vi.fn()}
      />,
    );
    await expect.element(screen.getByText('6일 후')).toBeVisible();
    await expect.element(screen.getByText('3 / 10')).toBeVisible();
    await screen.getByRole('button', { name: '다시 보내기' }).click();
    expect(onResend).toHaveBeenCalledWith(email.id);
    await screen.getByRole('button', { name: '복사' }).click();
    expect(onCopy).toHaveBeenCalledWith(link.url);
    await screen.getByRole('button', { name: '끄기' }).click();
    expect(onRevoke).toHaveBeenCalledWith(link.id);
  });

  it('암호문이 없는 옛 링크는 복사 없이 끄기만 보인다', async () => {
    const screen = await render(
      <InvitesView
        emails={[]}
        links={[{ ...link, url: null }]}
        now={now}
        onResend={vi.fn()}
        onRevoke={vi.fn()}
        onCopy={vi.fn()}
        onCreateLink={vi.fn()}
      />,
    );
    await expect
      .element(screen.getByRole('button', { name: '끄기' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '복사' }))
      .not.toBeInTheDocument();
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

describe('F07 감사 로그', () => {
  const AUDIT_PATH = '/workspaces/polaris/audit-logs';
  const searchOf = (path: string) =>
    new URL(path, window.location.origin).search.slice(1);
  const NEXT_CURSOR = 'next';
  const entry = (id: number, actorName: string, action: string) =>
    ({
      id: `0193a000-0000-7000-8000-00000000010${id}`,
      at: '2026-12-11T01:00:00.000Z',
      actorName,
      action,
      targetLabel: `대상 ${id}`,
    }) satisfies AuditEntry;
  const ROLE = entry(1, '민석', 'member.role_change');
  const GUIDE = entry(2, '민석', 'workspace.agent_guide_update');
  const ACCEPT = entry(3, '준호', 'invite.accept');

  function stubAudit() {
    return stubApi((call) => {
      if (!call.path.startsWith(AUDIT_PATH)) {
        return { body: { items: [OWNER, MEMBER] } };
      }
      const search = new URLSearchParams(searchOf(call.path));
      if (search.get('actor') === MEMBER.userId) {
        return { body: { items: [ACCEPT], nextCursor: null } };
      }
      return search.get('cursor') === NEXT_CURSOR
        ? { body: { items: [ACCEPT], nextCursor: null } }
        : { body: { items: [ROLE, GUIDE], nextCursor: NEXT_CURSOR } };
    });
  }
  /** src/ui Select: 칸을 열고 항목을 고른다 */
  async function pick(panel: Locator, label: string, option: string) {
    await panel.getByRole('combobox', { name: label }).click();
    await page.getByRole('option', { name: option }).click();
  }
  const auditCalls = (calls: { path: string }[]) =>
    calls
      .filter((call) => call.path.startsWith(AUDIT_PATH))
      .map((call) => searchOf(call.path));

  it('더 보기는 nextCursor로 다음 쪽을 이어 붙인다', async () => {
    const calls = stubAudit();
    const screen = await renderWithQuery(<AuditSection ws="polaris" />);
    await expect.element(screen.getByText('대상 2')).toBeVisible();
    await screen.getByRole('button', { name: '더 보기' }).click();
    await expect.element(screen.getByText('대상 3')).toBeVisible();
    await expect.element(screen.getByText('대상 1')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '더 보기' }))
      .not.toBeInTheDocument();
    expect(auditCalls(calls)).toEqual(['', 'cursor=next']);
  });

  it('필터: 사람 · 동작 · 기간을 고르면 그 조건으로 첫 쪽부터 다시 읽고, 초기화한다', async () => {
    const calls = stubAudit();
    const screen = await renderWithQuery(<AuditSection ws="polaris" />);
    await expect.element(screen.getByText('대상 1')).toBeVisible();

    await screen.getByRole('button', { name: '필터' }).click();
    const panel = screen.getByRole('dialog', { name: '감사 로그 필터' });
    await expect.element(panel).toBeVisible();
    await pick(panel, '사람', '준호');
    await expect.element(screen.getByText('대상 1')).not.toBeInTheDocument();
    await expect.element(screen.getByText('대상 3')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: '필터 1' }))
      .toBeVisible();

    await pick(panel, '동작', '초대 수락');
    await pick(panel, '기간', '최근 7일');
    await expect
      .element(screen.getByRole('button', { name: '필터 3' }))
      .toBeVisible();
    const lastSearch = () => new URLSearchParams(auditCalls(calls).at(-1));
    await expect
      .poll(() => Object.fromEntries(lastSearch()))
      .toMatchObject({ actor: MEMBER.userId, action: 'invite.accept' });
    expect(Date.parse(lastSearch().get('from') ?? '')).toBeLessThan(Date.now());

    await panel.getByRole('button', { name: '초기화' }).click();
    await expect.element(screen.getByText('대상 1')).toBeVisible();
    await expect.poll(() => auditCalls(calls).at(-1)).toBe('');
  });
});
