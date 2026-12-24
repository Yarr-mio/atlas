import { Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import {
  COPY_FAILED_MESSAGE,
  copyToClipboard,
} from '@/features/account-settings/lib/clipboard';
import {
  buildClaudeCliCommand,
  buildClaudePluginCommand,
  buildCursorDeeplink,
  buildOAuthMcpConfigJson,
  MCP_CLIENT_LABEL,
  MCP_CLIENTS,
  McpClient,
  type McpClientKind,
  originFromMcpUrl,
  resolveMcpServerUrl,
} from '@/features/account-settings/lib/mcp-snippets';
import { Badge, Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface McpConnectGuideCardProps {
  serverUrl?: string;
  onOpenPat?: () => void;
}

const COPY_KEY_URL = 'url';
const COPY_KEY_SNIPPET = 'snippet';

function SnippetBox({
  value,
  label,
  copied,
  onCopy,
}: {
  value: string;
  label: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-start gap-2 rounded-control border border-border-subtle bg-surface-subtle p-3">
      <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-caption text-text">
        {value}
      </pre>
      <Button variant="primary" size="sm" onClick={onCopy}>
        <Copy aria-hidden className="size-3.5" />
        {copied ? '복사됨' : label}
      </Button>
    </div>
  );
}

interface PanelProps {
  mcpUrl: string;
  copied: boolean;
  onCopy: (text: string) => void;
}

function ClaudePanel({ mcpUrl, copied, onCopy }: PanelProps) {
  const command = buildClaudeCliCommand(mcpUrl);
  const pluginCommand = buildClaudePluginCommand(originFromMcpUrl(mcpUrl));
  return (
    <div className="flex flex-col gap-2">
      <SnippetBox
        value={command}
        label="명령어 복사"
        copied={copied}
        onCopy={() => onCopy(command)}
      />
      <p className="text-caption text-text-tertiary">
        스킬 5종 플러그인은 Atlas 저장소 루트에서{' '}
        <code className="font-mono text-text-secondary">{pluginCommand}</code>를
        실행하세요.
      </p>
    </div>
  );
}

function CursorPanel({ mcpUrl, copied, onCopy }: PanelProps) {
  const configJson = buildOAuthMcpConfigJson(mcpUrl);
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
        value={configJson}
        label="설정 복사"
        copied={copied}
        onCopy={() => onCopy(configJson)}
      />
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

function ClientPanel({
  client,
  mcpUrl,
  copied,
  onCopy,
}: PanelProps & { client: McpClientKind }) {
  if (client === McpClient.Claude) {
    return <ClaudePanel mcpUrl={mcpUrl} copied={copied} onCopy={onCopy} />;
  }
  if (client === McpClient.Cursor) {
    return <CursorPanel mcpUrl={mcpUrl} copied={copied} onCopy={onCopy} />;
  }
  return <OtherPanel />;
}

function ServerUrlRow({
  mcpUrl,
  copied,
  onCopy,
}: {
  mcpUrl: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 shrink-0 text-caption font-medium text-text-secondary">
        서버 URL
      </span>
      <code className="min-w-0 flex-1 truncate rounded-control border border-border-subtle bg-surface-subtle px-3 py-1.5 font-mono text-body-sm text-text">
        {mcpUrl}
      </code>
      <Button variant="secondary" size="sm" onClick={onCopy}>
        <Copy aria-hidden className="size-3.5" />
        {copied ? '복사됨' : '복사'}
      </Button>
    </div>
  );
}

function ClientTabs({
  client,
  onSelect,
}: {
  client: McpClientKind;
  onSelect: (next: McpClientKind) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="AI 클라이언트 선택"
      className="inline-flex w-fit rounded-control bg-surface-muted p-1"
    >
      {MCP_CLIENTS.map((item) => {
        const active = item === client;
        return (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(item)}
            className={cx(
              'rounded-sm px-3 py-1 text-caption font-medium transition-colors',
              active
                ? 'bg-surface text-text shadow-xs'
                : 'text-text-secondary hover:text-text',
              FOCUS_RING,
            )}
          >
            {MCP_CLIENT_LABEL[item]}
          </button>
        );
      })}
    </div>
  );
}

function GuideFooter({ onOpenPat }: { onOpenPat?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-caption">
      <span className="text-text-tertiary">
        첫 연결 시 브라우저 동의 화면에서 팀 · 프로젝트 · 권한 6종을 직접
        선택합니다.
      </span>
      {onOpenPat && (
        <button
          type="button"
          onClick={onOpenPat}
          className={cx(
            'font-medium text-text-accent hover:underline',
            FOCUS_RING,
          )}
        >
          CI · 헤드리스 또는 수동 토큰이 필요하신가요? 고급 (PAT) →
        </button>
      )}
    </div>
  );
}

/** F01 연결 가이드 카드: MCP URL · 클라이언트별 탭 · 원클릭 복사 · PAT 바로가기 */
export function McpConnectGuideCard({
  serverUrl,
  onOpenPat,
}: McpConnectGuideCardProps) {
  const [client, setClient] = useState<McpClientKind>(McpClient.Claude);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const mcpUrl = serverUrl ?? resolveMcpServerUrl();

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    setCopyFailed(!ok);
    setCopiedKey(ok ? key : null);
  };

  return (
    <section
      aria-label="AI 에이전트 연결하기"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5"
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2 className="text-h3 font-semibold text-text">
            AI 에이전트 연결하기
          </h2>
          <Badge tone="info">OAuth 2.1</Badge>
        </div>
        <p className="text-body-sm text-text-secondary">
          Claude Code · Cursor · ChatGPT 등 내 AI 도구를 Polaris Atlas 원격 MCP
          서버에 연결하세요.
        </p>
      </div>
      <ServerUrlRow
        mcpUrl={mcpUrl}
        copied={copiedKey === COPY_KEY_URL}
        onCopy={() => void handleCopy(COPY_KEY_URL, mcpUrl)}
      />
      <ClientTabs
        client={client}
        onSelect={(next) => {
          setClient(next);
          setCopiedKey(null);
          setCopyFailed(false);
        }}
      />
      <ClientPanel
        client={client}
        mcpUrl={mcpUrl}
        copied={copiedKey === COPY_KEY_SNIPPET}
        onCopy={(text) => void handleCopy(COPY_KEY_SNIPPET, text)}
      />
      {copyFailed && (
        <p role="alert" className="text-caption text-text-danger">
          {COPY_FAILED_MESSAGE}
        </p>
      )}
      <GuideFooter onOpenPat={onOpenPat} />
    </section>
  );
}
