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
});
