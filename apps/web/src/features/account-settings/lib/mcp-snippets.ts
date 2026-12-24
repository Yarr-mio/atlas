export const McpClient = {
  Claude: 'claude',
  Cursor: 'cursor',
  Other: 'other',
} as const;

export const MCP_CLIENTS = [
  McpClient.Claude,
  McpClient.Cursor,
  McpClient.Other,
] as const;
export type McpClientKind = (typeof MCP_CLIENTS)[number];

export const MCP_CLIENT_LABEL: Record<McpClientKind, string> = {
  claude: 'Claude Code',
  cursor: 'Cursor',
  other: 'ChatGPT · 기타',
};

const JSON_INDENT = 2;

export function resolveMcpServerUrl(origin?: string): string {
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base.replace(/\/$/, '')}/mcp`;
}

export function buildClaudeCliCommand(mcpUrl: string): string {
  return `claude mcp add --transport http polaris-atlas ${mcpUrl}`;
}

export function buildCursorDeeplink(mcpUrl: string): string {
  const config = btoa(JSON.stringify({ url: mcpUrl }));
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=polaris-atlas&config=${encodeURIComponent(config)}`;
}

export function buildOAuthMcpConfigJson(mcpUrl: string): string {
  return JSON.stringify(
    {
      mcpServers: {
        'polaris-atlas': {
          type: 'http',
          url: mcpUrl,
        },
      },
    },
    null,
    JSON_INDENT,
  );
}

export function buildPatMcpConfigJson(mcpUrl: string, token: string): string {
  return JSON.stringify(
    {
      mcpServers: {
        'polaris-atlas': {
          type: 'http',
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      },
    },
    null,
    JSON_INDENT,
  );
}
