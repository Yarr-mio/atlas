import { Copy } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useId, useState } from 'react';
import { McpClientPanel } from '@/features/account-settings/components/McpClientPanels';
import {
  COPY_FAILED_MESSAGE,
  copyToClipboard,
} from '@/features/account-settings/lib/clipboard';
import {
  MCP_CLIENT_LABEL,
  MCP_CLIENTS,
  McpClient,
  type McpClientKind,
  resolveMcpServerUrl,
} from '@/features/account-settings/lib/mcp-snippets';
import { tabForKey } from '@/features/account-settings/lib/tab-keys';
import { Badge, Button, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

export interface McpConnectGuideCardProps {
  serverUrl?: string;
  onOpenPat?: () => void;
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

const tabId = (idPrefix: string, client: McpClientKind) =>
  `${idPrefix}-${client}`;
const panelId = (idPrefix: string) => `${idPrefix}-panel`;

function ClientTabs({
  idPrefix,
  client,
  onSelect,
}: {
  idPrefix: string;
  client: McpClientKind;
  onSelect: (next: McpClientKind) => void;
}) {
  const handleKeyDown = (event: KeyboardEvent) => {
    const next = tabForKey(MCP_CLIENTS, client, event);
    if (next === null) {
      return;
    }
    event.preventDefault();
    onSelect(next);
    document.getElementById(tabId(idPrefix, next))?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="AI 클라이언트 선택"
      className="inline-flex w-fit max-w-full flex-wrap rounded-control bg-surface-muted p-1"
    >
      {MCP_CLIENTS.map((item) => {
        const active = item === client;
        return (
          <button
            key={item}
            id={tabId(idPrefix, item)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={panelId(idPrefix)}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(item)}
            onKeyDown={handleKeyDown}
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

/** 탭 목록과 고른 탭의 본문. 둘을 서로 잇는 id를 여기서 만든다 */
function ClientTabbedPanel({
  client,
  onSelect,
  children,
}: {
  client: McpClientKind;
  onSelect: (next: McpClientKind) => void;
  children: ReactNode;
}) {
  const idPrefix = useId();
  return (
    <>
      <ClientTabs idPrefix={idPrefix} client={client} onSelect={onSelect} />
      <div
        id={panelId(idPrefix)}
        role="tabpanel"
        aria-labelledby={tabId(idPrefix, client)}
        tabIndex={0}
        className={cx('rounded-control', FOCUS_RING)}
      >
        {children}
      </div>
    </>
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
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const mcpUrl = serverUrl ?? resolveMcpServerUrl();

  const handleCopy = async (text: string) => {
    const ok = await copyToClipboard(text);
    setCopyFailed(!ok);
    setCopiedText(ok ? text : null);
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
          Claude Code · Codex · Cursor · Gemini · ChatGPT 등 내 AI 도구를
          Polaris Atlas 원격 MCP 서버에 연결하세요.
        </p>
      </div>
      <ServerUrlRow
        mcpUrl={mcpUrl}
        copied={copiedText === mcpUrl}
        onCopy={() => void handleCopy(mcpUrl)}
      />
      <ClientTabbedPanel
        client={client}
        onSelect={(next) => {
          setClient(next);
          setCopiedText(null);
          setCopyFailed(false);
        }}
      >
        <McpClientPanel
          client={client}
          mcpUrl={mcpUrl}
          copiedText={copiedText}
          onCopy={(text) => void handleCopy(text)}
        />
      </ClientTabbedPanel>
      {copyFailed && (
        <p role="alert" className="text-caption text-text-danger">
          {COPY_FAILED_MESSAGE}
        </p>
      )}
      <GuideFooter onOpenPat={onOpenPat} />
    </section>
  );
}
