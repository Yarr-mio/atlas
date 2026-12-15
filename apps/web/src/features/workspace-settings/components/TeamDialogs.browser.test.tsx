import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button } from '@/ui';
import {
  TeamDialog,
  TeamDialogs,
  useTeamDialog,
} from '@/features/workspace-settings/components/TeamDialogs';
import { HttpMethod, stubApi } from '@/shared/testing/stub-api';

const NO_CONTENT = 204;
const WS = 'polaris';

/** 팀 설정 머리의 초대하기 버튼 자리 */
function Harness({ onChanged = vi.fn() }: { onChanged?: () => void }) {
  const dialog = useTeamDialog();
  return (
    <>
      <Button onClick={() => dialog.show(TeamDialog.Invite)}>초대하기</Button>
      <TeamDialogs ws={WS} dialog={dialog} onChanged={onChanged} />
    </>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('H04 팀 초대', () => {
  it('초대 링크 만들기…를 누르면 H04가 닫히고 K04가 열린다', async () => {
    const screen = await render(<Harness />);
    await screen.getByRole('button', { name: '초대하기' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '팀에 초대' }))
      .toBeVisible();

    await screen.getByRole('button', { name: '초대 링크 만들기…' }).click();
    await expect
      .element(screen.getByRole('dialog', { name: '초대 링크' }))
      .toBeVisible();
    await expect
      .element(screen.getByRole('dialog', { name: '팀에 초대' }))
      .not.toBeInTheDocument();
  });

  it('Enter 전에는 안내를 보이고, 보낸 뒤 완료 Toast를 띄운다', async () => {
    const calls = stubApi(() => ({ status: NO_CONTENT }));
    const onChanged = vi.fn();
    const screen = await render(<Harness onChanged={onChanged} />);
    await screen.getByRole('button', { name: '초대하기' }).click();

    const email = screen.getByRole('textbox', { name: '이메일' });
    await email.fill('partner@example.com');
    await expect.element(email).toHaveAccessibleDescription(/Enter를 누르면/);
    await expect
      .element(screen.getByRole('button', { name: '초대 보내기' }))
      .toBeDisabled();

    await userEvent.keyboard('{Enter}');
    await expect
      .element(screen.getByText('Enter를 누르면', { exact: false }))
      .not.toBeInTheDocument();
    await screen.getByRole('button', { name: '초대 보내기' }).click();

    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent('1명에게 초대를 보냈습니다.');
    await expect
      .element(screen.getByRole('dialog', { name: '팀에 초대' }))
      .not.toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
    expect(calls).toEqual([
      {
        method: HttpMethod.Post,
        path: `/workspaces/${WS}/invites`,
        body: { emails: ['partner@example.com'], role: 'member' },
      },
    ]);
  });
});

describe('K04 초대 링크', () => {
  it('Select로 만료를 고르고, 만든 뒤 최대 사용 횟수는 읽기 전용 · 보통 모양이다', async () => {
    const created = {
      link: {
        id: '0193a000-0000-7000-8000-000000000011',
        role: 'member',
        useCount: 0,
        maxUses: 10,
        expiresAt: '2026-12-12T12:00:00.000Z',
        url: 'https://atlas.example/invite/token',
      },
      url: 'https://atlas.example/invite/token',
    };
    const calls = stubApi(() => ({ body: created }));
    const screen = await render(<Harness />);
    await screen.getByRole('button', { name: '초대하기' }).click();
    await screen.getByRole('button', { name: '초대 링크 만들기…' }).click();

    await screen.getByRole('combobox', { name: '만료' }).click();
    await screen.getByRole('option', { name: '1일' }).click();
    await screen.getByRole('button', { name: '만들기' }).click();

    const maxUses = screen.getByRole('textbox', { name: '최대 사용 횟수' });
    await expect.element(maxUses).toHaveAttribute('readonly');
    await expect.element(maxUses).toBeEnabled();
    expect(calls[0]?.body).toEqual({
      role: 'member',
      expiresInDays: 1,
      maxUses: 10,
    });
  });
});
