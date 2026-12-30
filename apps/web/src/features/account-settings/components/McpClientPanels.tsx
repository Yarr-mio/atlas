import { Copy, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  buildAntigravityCliCommand,
  buildClaudeCliCommand,
  buildClaudePluginCommand,
  buildCodexCliCommand,
  buildCursorDeeplink,
  buildGeminiCliCommand,
  buildOAuthMcpConfigJson,
  McpClient,
  type McpClientKind,
  originFromMcpUrl,
} from '@/features/account-settings/lib/mcp-snippets';
import { Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

interface PanelProps {
  mcpUrl: string;
  /** 마지막으로 복사한 글 */
  copiedText: string | null;
  onCopy: (text: string) => void;
}

function SnippetBox({
  value,
  label,
  copiedText,
  onCopy,
}: Omit<PanelProps, 'mcpUrl'> & { value: string; label: string }) {
  return (
    <div className="flex items-start gap-2 rounded-control border border-border-subtle bg-surface-subtle p-3">
      <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-caption text-text">
        {value}
      </pre>
      <Button variant="primary" size="sm" onClick={() => onCopy(value)}>
        <Copy aria-hidden className="size-3.5" />
        {copiedText === value ? '복사됨' : label}
      </Button>
    </div>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="text-caption text-text-tertiary">{children}</p>;
}

/** 문장 속 명령. 좁은 화면에서는 긴 주소 중간에서도 줄을 바꾼다 */
function InlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="font-mono wrap-anywhere text-text-secondary">
      {children}
    </code>
  );
}

function ClaudePanel({ mcpUrl, ...copy }: PanelProps) {
  const pluginCommand = buildClaudePluginCommand(originFromMcpUrl(mcpUrl));
  return (
    <div className="flex flex-col gap-2">
      <SnippetBox
        value={buildClaudeCliCommand(mcpUrl)}
        label="명령어 복사"
        {...copy}
      />
      <Hint>
        스킬 5종 플러그인은 Atlas 저장소 루트에서{' '}
        <InlineCode>{pluginCommand}</InlineCode>를 실행하세요.
      </Hint>
    </div>
  );
}

function CodexPanel({ mcpUrl, ...copy }: PanelProps) {
  return (
    <div className="flex flex-col gap-2">
      <SnippetBox
        value={buildCodexCliCommand(mcpUrl)}
        label="명령어 복사"
        {...copy}
      />
      <Hint>
        등록하면 브라우저 동의 화면이 열립니다. 열리지 않거나 다시 로그인할 때는{' '}
        <InlineCode>codex mcp login polaris-atlas</InlineCode>를 실행하세요.
      </Hint>
    </div>
  );
}

function CursorPanel({ mcpUrl, ...copy }: PanelProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={buildCursorDeeplink(mcpUrl)}
          className={cx(
            'inline-flex h-8 items-center gap-1.5 rounded-control bg-accent px-3 text-body-sm font-medium text-text-inverse hover:bg-accent-hover',
            FOCUS_RING,
          )}
        >
          <ExternalLink aria-hidden className="size-3.5" />
          Cursor에 바로 추가
        </a>
        <span className="text-caption text-text-tertiary">
          또는 아래 설정을 <code className="font-mono">mcp.json</code>에 붙여
          넣으세요.
        </span>
      </div>
      <SnippetBox
        value={buildOAuthMcpConfigJson(mcpUrl)}
        label="설정 복사"
        {...copy}
      />
    </div>
  );
}

function CliGroup({
  name,
  audience,
  children,
}: {
  name: string;
  audience: string;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={name} className="flex flex-col gap-1.5">
      <p className="text-caption text-text-secondary">
        <span className="font-medium text-text">{name}</span> · {audience}
      </p>
      {children}
    </div>
  );
}

function GeminiPanel({ mcpUrl, ...copy }: PanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <CliGroup name="Antigravity CLI" audience="개인 Google 계정">
        <SnippetBox
          value={buildAntigravityCliCommand(mcpUrl)}
          label="명령어 복사"
          {...copy}
        />
        <Hint>
          등록한 뒤 <InlineCode>agy</InlineCode>에서{' '}
          <InlineCode>/mcp</InlineCode>를 열어 로그인하세요.
        </Hint>
      </CliGroup>
      <CliGroup name="Gemini CLI" audience="회사 계정 · API 키">
        <SnippetBox
          value={buildGeminiCliCommand(mcpUrl)}
          label="명령어 복사"
          {...copy}
        />
        <Hint>
          등록한 뒤 <InlineCode>gemini</InlineCode>에서{' '}
          <InlineCode>/mcp auth polaris-atlas</InlineCode>로 로그인하세요.
        </Hint>
      </CliGroup>
    </div>
  );
}

function OtherPanel() {
  return (
    <div className="flex flex-col gap-1.5 rounded-control border border-border-subtle bg-surface-subtle p-3 text-caption text-text-secondary">
      <p>
        ChatGPT 등 원격 MCP(Streamable HTTP) 지원 앱의 커넥터 설정에 위{' '}
        <span className="font-medium text-text">서버 URL</span>을 그대로
        등록하세요.
      </p>
      <p className="text-text-tertiary">
        별도 JSON 없이 OAuth 2.1 자동 탐색으로 로그인과 권한 동의가 진행됩니다.
        수동 헤더 설정이 필요한 CLI는 PAT 발급 후 형식에 맞는 스니펫을
        사용하세요.
      </p>
    </div>
  );
}

const CLIENT_PANELS: Record<McpClientKind, (props: PanelProps) => ReactNode> = {
  [McpClient.Claude]: ClaudePanel,
  [McpClient.Codex]: CodexPanel,
  [McpClient.Cursor]: CursorPanel,
  [McpClient.Gemini]: GeminiPanel,
  [McpClient.Other]: OtherPanel,
};

/** 고른 클라이언트의 연결 방법 */
export function McpClientPanel({
  client,
  ...props
}: PanelProps & { client: McpClientKind }) {
  const Panel = CLIENT_PANELS[client];
  return <Panel {...props} />;
}
