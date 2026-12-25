import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { ConnectedAppsSection } from '@/features/account-settings/components/ConnectedAppsSection';
import { McpConnectGuideCard } from '@/features/account-settings/components/McpConnectGuideCard';
import { PatIssuedDialog } from '@/features/account-settings/components/PatIssuedDialog';

const SERVER_URL = 'https://atlas.example.com/mcp';

describe('MCP 연결 가이드 · PAT 복사 리뷰 회귀 테스트 (#41~#44)', () => {
  it('클립보드가 없거나 거부되면 복사됨 대신 오류를 표시한다 (#41)', async () => {
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: undefined,
      });
      const guide = await render(
        <McpConnectGuideCard serverUrl={SERVER_URL} />,
      );
      await guide.getByRole('button', { name: '복사', exact: true }).click();
      await expect
        .element(guide.getByText(/클립보드에 복사하지 못했습니다/))
        .toBeVisible();
      expect(guide.container.textContent).not.toContain('복사됨');
      await guide.unmount();

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      });
      const modal = await render(
        <PatIssuedDialog
          open
          tokenName="Local Agent"
          token="pat_secret_once"
          serverUrl={SERVER_URL}
          onClose={vi.fn()}
        />,
      );
      await modal.getByRole('button', { name: '설정 복사' }).click();
      await expect
        .element(modal.getByText(/클립보드에 복사하지 못했습니다/))
        .toBeVisible();
      expect(modal.container.textContent).not.toContain('복사됨');
    } finally {
      if (original) {
        Object.defineProperty(navigator, 'clipboard', original);
      }
    }
  });

  it('복사에 성공하면 복사됨으로 바뀐다 (#41)', async () => {
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    const writeText = vi.fn().mockResolvedValue(undefined);
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      });
      const guide = await render(
        <McpConnectGuideCard serverUrl={SERVER_URL} />,
      );
      await guide.getByRole('button', { name: '복사', exact: true }).click();
      await expect.element(guide.getByText('복사됨')).toBeVisible();
      expect(writeText).toHaveBeenCalledWith(SERVER_URL);
    } finally {
      if (original) {
        Object.defineProperty(navigator, 'clipboard', original);
      }
    }
  });

  it('Codex TOML 스니펫과 ChatGPT URL 안내, 플러그인 서버 주소를 표시한다 (#42 #43)', async () => {
    const onOpenPat = vi.fn();
    const guide = await render(
      <McpConnectGuideCard serverUrl={SERVER_URL} onOpenPat={onOpenPat} />,
    );
    await expect
      .element(
        guide.getByText(
          'POLARIS_ATLAS_URL=https://atlas.example.com claude --plugin-dir ./plugins/polaris-atlas',
        ),
      )
      .toBeVisible();
    await expect.element(guide.getByText(/Atlas 저장소 루트/)).toBeVisible();

    await guide.getByRole('tab', { name: 'Cursor' }).click();
    const cursorLink = guide.getByRole('link', { name: 'Cursor에 바로 추가' });
    await expect.element(cursorLink).toBeVisible();
    expect(cursorLink.element().getAttribute('href')).toContain(
      'cursor://anysphere.cursor-deeplink/mcp/install',
    );

    await guide.getByRole('tab', { name: 'ChatGPT · 기타' }).click();
    await expect.element(guide.getByText(/OAuth 2\.1 자동 탐색/)).toBeVisible();
    expect(guide.container.textContent).not.toContain('mcpServers');

    await guide.getByRole('button', { name: /고급 \(PAT\)/ }).click();
    expect(onOpenPat).toHaveBeenCalledOnce();

    const modal = await render(
      <PatIssuedDialog
        open
        tokenName="Codex Agent"
        token="pat_secret_once"
        serverUrl={SERVER_URL}
        onClose={vi.fn()}
      />,
    );
    await modal.getByRole('tab', { name: /TOML \(Codex/ }).click();
    await expect
      .element(modal.getByText(/\[mcp_servers\.polaris-atlas\]/))
      .toBeVisible();
    await expect
      .element(
        modal.getByText(
          /http_headers = \{ Authorization = "Bearer pat_secret_once" \}/,
        ),
      )
      .toBeVisible();
  });

  it('Codex와 Gemini 탭은 서버 주소가 들어간 명령을 각각 복사한다', async () => {
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    const writeText = vi.fn().mockResolvedValue(undefined);
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      });
      const guide = await render(
        <McpConnectGuideCard serverUrl={SERVER_URL} />,
      );
      await guide.getByRole('tab', { name: 'Codex' }).click();
      await guide.getByRole('button', { name: '명령어 복사' }).click();
      expect(writeText).toHaveBeenLastCalledWith(
        `codex mcp add polaris-atlas --url ${SERVER_URL}`,
      );
      await expect
        .element(guide.getByText('codex mcp login polaris-atlas'))
        .toBeVisible();

      await guide.getByRole('tab', { name: 'Gemini' }).click();
      const group = (name: string) => guide.getByRole('group', { name });
      const copyIn = (name: string) =>
        group(name).getByRole('button', { name: '명령어 복사' });
      await copyIn('Antigravity CLI').click();
      expect(writeText).toHaveBeenLastCalledWith(
        `agy mcp add polaris-atlas ${SERVER_URL}`,
      );
      await expect.element(guide.getByText('복사됨')).toBeVisible();
      await copyIn('Gemini CLI').click();
      expect(writeText).toHaveBeenLastCalledWith(
        `gemini mcp add --scope user --transport http polaris-atlas ${SERVER_URL}`,
      );
      await expect
        .element(group('Gemini CLI').getByText('복사됨'))
        .toBeVisible();
      await expect.element(copyIn('Antigravity CLI')).toBeVisible();
    } finally {
      if (original) {
        Object.defineProperty(navigator, 'clipboard', original);
      }
    }
  });

  it('/me/agent-grants 조회가 500이어도 연결 가이드 카드와 오류를 함께 보여 준다 (#44)', async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        new Response(JSON.stringify({ detail: 'boom' }), {
          status: 500,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    try {
      const screen = await render(
        <QueryClientProvider client={client}>
          <ConnectedAppsSection />
        </QueryClientProvider>,
      );
      await expect
        .element(screen.getByText('AI 에이전트 연결하기'))
        .toBeVisible();
      await expect
        .element(screen.getByText('연결된 앱 목록을 불러오지 못했습니다.'))
        .toBeVisible();
      await expect
        .element(screen.getByRole('button', { name: '다시 시도' }))
        .toBeVisible();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
