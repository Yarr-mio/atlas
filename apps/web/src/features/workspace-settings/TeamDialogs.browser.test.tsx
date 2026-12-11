import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button } from '@/ui';
import {
  TeamDialog,
  TeamDialogs,
  useTeamDialog,
} from '@/features/workspace-settings/TeamDialogs';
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
