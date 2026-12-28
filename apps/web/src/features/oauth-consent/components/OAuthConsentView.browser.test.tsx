import type { OAuthConsentContext } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { OAuthConsentView } from '@/features/oauth-consent/components/OAuthConsentView';

const CONTEXT: OAuthConsentContext = {
  client: {
    clientId: 'https://claude.example.com/client.json',
    clientName: 'Claude Code',
    clientUri: 'https://claude.example.com',
    logoUri: null,
    verified: false,
    kind: 'cimd',
  },
  user: {
    id: '0193a000-0000-7000-8000-000000000001',
    name: '김효찬',
    email: 'hyochan@example.com',
  },
  requestedScopes: ['read', 'write'],
  resource: 'http://localhost:3000/mcp',
  redirectUri: 'http://127.0.0.1:4321/cb',
  state: 'state-xyz',
  codeChallenge: 'a'.repeat(43),
  workspaces: [
    {
      id: '0193a000-0000-7000-8000-000000000010',
      slug: 'polaris',
      name: 'Polaris',
      role: 'owner',
      projects: [
        {
          id: '0193a000-0000-7000-8000-000000000020',
          key: 'ATLAS',
          name: 'Atlas',
        },
      ],
    },
  ],
};

describe('J03 OAuthConsentView', () => {
  it('확인된 앱 배지, 6종 권한, 다른 계정으로, 허용/거부를 처리한다', async () => {
    const onDecision = vi.fn();
    const onSwitchAccount = vi.fn();
    const screen = await render(
      <OAuthConsentView
        context={CONTEXT}
        onDecision={onDecision}
        onSwitchAccount={onSwitchAccount}
      />,
    );

    await expect.element(screen.getByText('외부 메타데이터 앱')).toBeVisible();
    await expect.element(screen.getByText('claude.example.com')).toBeVisible();
    await expect.element(screen.getByText('127.0.0.1:4321')).toBeVisible();
    await expect.element(screen.getByText('김효찬')).toBeVisible();
    await expect.element(screen.getByText('QA 쓰기')).toBeVisible();

    await screen.getByRole('button', { name: '다른 계정으로' }).click();
    expect(onSwitchAccount).toHaveBeenCalledOnce();

    await screen.getByText('QA 쓰기').click();
    await screen.getByRole('button', { name: '허용' }).click();
    expect(onDecision).toHaveBeenCalledWith(
      expect.objectContaining({
        decision: 'approve',
        workspaceSlug: 'polaris',
        projectIds: [],
        scopes: ['read', 'write', 'qa:write'],
      }),
    );

    await screen.getByRole('button', { name: '거부' }).click();
    expect(onDecision).toHaveBeenLastCalledWith(
      expect.objectContaining({ decision: 'deny' }),
    );
  });

  it('DCR 앱은 미확인 앱 배지를 표시한다', async () => {
    const screen = await render(
      <OAuthConsentView
        context={{
          ...CONTEXT,
          client: { ...CONTEXT.client, verified: false, kind: 'dcr' },
        }}
        onDecision={vi.fn()}
        onSwitchAccount={vi.fn()}
      />,
    );
    await expect.element(screen.getByText('미확인 앱')).toBeVisible();
  });

  it('내 컴퓨터로 돌아오는 앱은 요청한 권한 · 모든 프로젝트가 미리 선택되고 경고가 없다', async () => {
    const screen = await render(
      <OAuthConsentView
        context={CONTEXT}
        onDecision={vi.fn()}
        onSwitchAccount={vi.fn()}
      />,
    );
    await expect
      .element(screen.getByRole('checkbox', { name: /문서 쓰기/ }))
      .toBeChecked();
    await expect
      .element(screen.getByRole('checkbox', { name: '모든 프로젝트' }))
      .toBeChecked();
    expect(screen.getByRole('note').query()).toBeNull();
  });

  describe('확인되지 않은 앱이 외부 서버로 권한을 가져갈 때', () => {
    const EXTERNAL_HOST = `claude.ai.${'login-check.'.repeat(8)}example.net`;
    const EXTERNAL: OAuthConsentContext = {
      ...CONTEXT,
      client: { ...CONTEXT.client, kind: 'dcr' },
      requestedScopes: ['read', 'write', 'issue:write'],
      redirectUri: `https://${EXTERNAL_HOST}/cb`,
    };

    it('이동 주소를 자르지 않고 끝까지 보이며, 그 서버로 권한이 넘어간다고 알린다', async () => {
      const screen = await render(
        <OAuthConsentView
          context={EXTERNAL}
          onDecision={vi.fn()}
          onSwitchAccount={vi.fn()}
        />,
      );
      const address = screen
        .getByRole('definition')
        .filter({ hasText: EXTERNAL_HOST });
      await expect.element(address).toBeVisible();
      const box = address.element();
      expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
      expect(screen.getByRole('note').element().textContent).toContain(
        EXTERNAL_HOST,
      );
    });

    it('읽기만 미리 선택하고, 프로젝트와 쓰기 권한은 사람이 골라야 허용된다', async () => {
      const onDecision = vi.fn();
      const screen = await render(
        <OAuthConsentView
          context={EXTERNAL}
          onDecision={onDecision}
          onSwitchAccount={vi.fn()}
        />,
      );
      const approve = screen.getByRole('button', { name: '허용' });
      await expect
        .element(screen.getByRole('checkbox', { name: /^읽기/ }))
        .toBeChecked();
      await expect
        .element(screen.getByRole('checkbox', { name: /문서 쓰기/ }))
        .not.toBeChecked();
      expect(screen.getByText('앱이 요청함').elements()).toHaveLength(3);
      await expect.element(approve).toBeDisabled();

      await screen.getByRole('checkbox', { name: 'Atlas (ATLAS)' }).click();
      await screen.getByRole('checkbox', { name: /이슈 쓰기/ }).click();
      await approve.click();
      expect(onDecision).toHaveBeenCalledWith(
        expect.objectContaining({
          decision: 'approve',
          projectIds: ['0193a000-0000-7000-8000-000000000020'],
          scopes: ['read', 'issue:write'],
        }),
      );
    });

    it('직접 관리하는 확인된 앱은 외부 주소여도 경고하지 않는다', async () => {
      const screen = await render(
        <OAuthConsentView
          context={{
            ...EXTERNAL,
            client: { ...EXTERNAL.client, kind: 'static', verified: true },
          }}
          onDecision={vi.fn()}
          onSwitchAccount={vi.fn()}
        />,
      );
      await expect.element(screen.getByText('확인된 앱')).toBeVisible();
      expect(screen.getByRole('note').query()).toBeNull();
    });
  });
});
