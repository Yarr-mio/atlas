import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { McpConnectGuideCard } from '@/features/account-settings/components/McpConnectGuideCard';
import {
  MCP_CLIENT_LABEL,
  MCP_CLIENTS,
  McpClient,
  type McpClientKind,
} from '@/features/account-settings/lib/mcp-snippets';
import { useViewport } from '@/shared/testing/viewport';

const SERVER_URL = 'https://atlas.example.com/mcp';
const NARROW = { width: 320, height: 800 };
/** 개인 설정 탭 본문의 안쪽 여백(p-7) */
const PAGE_PADDING_CLASS = 'p-7';

const tab = (client: McpClientKind) =>
  page.getByRole('tab', { name: MCP_CLIENT_LABEL[client], exact: true });

const expectSelected = async (client: McpClientKind) => {
  await expect.element(tab(client)).toHaveFocus();
  for (const item of MCP_CLIENTS) {
    await expect
      .element(tab(item))
      .toHaveAttribute('aria-selected', String(item === client));
  }
  await expect
    .element(page.getByRole('tabpanel', { name: MCP_CLIENT_LABEL[client] }))
    .toBeVisible();
};

describe('MCP 연결 가이드 탭 키보드 이동', () => {
  it('탭과 본문이 서로를 가리킨다', async () => {
    await render(<McpConnectGuideCard serverUrl={SERVER_URL} />);
    for (const client of MCP_CLIENTS) {
      await tab(client).click();
      const panel = page.getByRole('tabpanel');
      await expect
        .element(panel)
        .toHaveAttribute('aria-labelledby', tab(client).element().id);
      await expect
        .element(tab(client))
        .toHaveAttribute('aria-controls', panel.element().id);
      await expect
        .element(panel)
        .toHaveAccessibleName(MCP_CLIENT_LABEL[client]);
    }
  });

  it('좌우 방향키로 옮기며 고르고, 양 끝에서는 반대쪽으로 돈다', async () => {
    await render(<McpConnectGuideCard serverUrl={SERVER_URL} />);
    await tab(McpClient.Claude).click();
    await userEvent.keyboard('{ArrowRight}');
    await expectSelected(McpClient.Codex);
    await userEvent.keyboard('{ArrowLeft}');
    await expectSelected(McpClient.Claude);
    await userEvent.keyboard('{ArrowLeft}');
    await expectSelected(McpClient.Other);
    await userEvent.keyboard('{ArrowRight}');
    await expectSelected(McpClient.Claude);
  });

  it('Home은 첫 탭, End는 마지막 탭으로 옮긴다', async () => {
    await render(<McpConnectGuideCard serverUrl={SERVER_URL} />);
    await tab(McpClient.Cursor).click();
    await userEvent.keyboard('{End}');
    await expectSelected(McpClient.Other);
    await userEvent.keyboard('{Home}');
    await expectSelected(McpClient.Claude);
  });

  it('위아래 방향키와 조합키를 누른 방향키는 탭을 바꾸지 않는다', async () => {
    await render(<McpConnectGuideCard serverUrl={SERVER_URL} />);
    await tab(McpClient.Codex).click();
    await userEvent.keyboard('{ArrowDown}{ArrowUp}');
    await expectSelected(McpClient.Codex);
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    await expectSelected(McpClient.Codex);
  });

  it('Tab 키로는 고른 탭에만 들어가고, 다음 Tab은 그 탭의 본문으로 간다', async () => {
    await render(<McpConnectGuideCard serverUrl={SERVER_URL} />);
    await tab(McpClient.Cursor).click();
    await userEvent.tab({ shift: true });
    await expect
      .element(page.getByRole('button', { name: '복사', exact: true }))
      .toHaveFocus();
    await userEvent.tab();
    await expect.element(tab(McpClient.Cursor)).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('tabpanel')).toHaveFocus();
    await userEvent.tab();
    await expect
      .element(page.getByRole('link', { name: 'Cursor에 바로 추가' }))
      .toHaveFocus();
  });
});

describe('MCP 연결 가이드 탭별 복사 내용', () => {
  const writeText = vi.fn<(text: string) => Promise<void>>();
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  });

  afterEach(() => {
    if (original) {
      Object.defineProperty(navigator, 'clipboard', original);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  /** 탭의 복사 버튼을 차례로 눌러 클립보드에 들어간 글을 모은다 */
  const copyAll = async (client: McpClientKind): Promise<string[]> => {
    await tab(client).click();
    const buttons = page.getByRole('tabpanel').getByRole('button');
    const count = buttons.elements().length;
    for (let index = 0; index < count; index += 1) {
      await buttons.nth(index).click();
    }
    return writeText.mock.calls.map(([text]) => text);
  };

  it.each<{ client: McpClientKind; copied: string[] }>([
    {
      client: McpClient.Claude,
      copied: [
        'claude mcp add --transport http polaris-atlas https://atlas.example.com/mcp',
      ],
    },
    {
      client: McpClient.Codex,
      copied: [
        'codex mcp add polaris-atlas --url https://atlas.example.com/mcp',
      ],
    },
    {
      client: McpClient.Gemini,
      copied: [
        'agy mcp add polaris-atlas https://atlas.example.com/mcp',
        'gemini mcp add --scope user --transport http polaris-atlas https://atlas.example.com/mcp',
      ],
    },
    { client: McpClient.Other, copied: [] },
  ])('$client 탭은 정해진 명령만 복사한다', async ({ client, copied }) => {
    await render(<McpConnectGuideCard serverUrl={SERVER_URL} />);
    expect(await copyAll(client)).toEqual(copied);
  });

  it('Cursor 탭은 서버 주소가 든 mcp.json 설정을 복사하고, 바로 추가 링크도 같은 주소를 쓴다', async () => {
    await render(<McpConnectGuideCard serverUrl={SERVER_URL} />);
    const [config, ...rest] = await copyAll(McpClient.Cursor);
    expect(rest).toEqual([]);
    expect(JSON.parse(config ?? '')).toEqual({
      mcpServers: { 'polaris-atlas': { type: 'http', url: SERVER_URL } },
    });

    const link = page
      .getByRole('link', { name: 'Cursor에 바로 추가' })
      .element() as HTMLAnchorElement;
    const params = new URL(link.href).searchParams;
    expect(params.get('name')).toBe('polaris-atlas');
    expect(JSON.parse(atob(params.get('config') ?? ''))).toEqual({
      url: SERVER_URL,
    });
  });
});

describe('MCP 연결 가이드 폭 320px', () => {
  useViewport(NARROW);

  it.each(MCP_CLIENTS)('%s 탭이 가로로 넘치지 않는다', async (client) => {
    await render(
      <div className={PAGE_PADDING_CLASS}>
        <McpConnectGuideCard serverUrl={SERVER_URL} onOpenPat={vi.fn()} />
      </div>,
    );
    await tab(client).click();
    const card = page
      .getByRole('region', { name: 'AI 에이전트 연결하기' })
      .element();
    expect(document.documentElement.clientWidth).toBe(NARROW.width);
    expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      NARROW.width,
    );
  });
});
