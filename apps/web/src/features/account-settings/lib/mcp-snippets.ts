export const McpClient = {
  Claude: 'claude',
  Codex: 'codex',
  Cursor: 'cursor',
  Gemini: 'gemini',
  Other: 'other',
} as const;

export const MCP_CLIENTS = [
  McpClient.Claude,
  McpClient.Codex,
  McpClient.Cursor,
  McpClient.Gemini,
  McpClient.Other,
] as const;
export type McpClientKind = (typeof MCP_CLIENTS)[number];

export const MCP_CLIENT_LABEL: Record<McpClientKind, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  cursor: 'Cursor',
  gemini: 'Gemini',
  other: 'ChatGPT · 기타',
};

export const PatSnippetFormat = {
  Json: 'json',
  Toml: 'toml',
} as const;

export const PAT_SNIPPET_FORMATS = [
  PatSnippetFormat.Json,
  PatSnippetFormat.Toml,
] as const;
export type PatSnippetFormatKind = (typeof PAT_SNIPPET_FORMATS)[number];

export const PAT_SNIPPET_LABEL: Record<PatSnippetFormatKind, string> = {
  json: 'JSON (Cursor · Gemini CLI · 일반)',
  toml: 'TOML (Codex config.toml)',
};

const JSON_INDENT = 2;

export function resolveOrigin(origin?: string): string {
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return base.replace(/\/$/, '');
}

export function resolveMcpServerUrl(origin?: string): string {
  return `${resolveOrigin(origin)}/mcp`;
}

export function originFromMcpUrl(mcpUrl: string): string {
  return mcpUrl.replace(/\/mcp\/?$/, '');
}

export function buildClaudeCliCommand(mcpUrl: string): string {
  return `claude mcp add --transport http polaris-atlas ${mcpUrl}`;
}

export function buildClaudePluginCommand(origin?: string): string {
  return `POLARIS_ATLAS_URL=${resolveOrigin(origin)} claude --plugin-dir ./plugins/polaris-atlas`;
}

/** OAuth 서버면 등록하면서 바로 브라우저 동의 화면을 연다. login을 이어 붙이면 동의가 두 번 뜬다 */
export function buildCodexCliCommand(mcpUrl: string): string {
  return `codex mcp add polaris-atlas --url ${mcpUrl}`;
}

/** Antigravity CLI. 주소가 http(s)면 원격 서버로 등록한다 */
export function buildAntigravityCliCommand(mcpUrl: string): string {
  return `agy mcp add polaris-atlas ${mcpUrl}`;
}

export function buildGeminiCliCommand(mcpUrl: string): string {
  return `gemini mcp add --scope user --transport http polaris-atlas ${mcpUrl}`;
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

export function buildPatCodexToml(mcpUrl: string, token: string): string {
  const url = JSON.stringify(mcpUrl);
  const auth = JSON.stringify(`Bearer ${token}`);
  return `[mcp_servers.polaris-atlas]\nurl = ${url}\nhttp_headers = { Authorization = ${auth} }`;
}
