import { Copy } from 'lucide-react';
import { useState } from 'react';
import {
  COPY_FAILED_MESSAGE,
  copyToClipboard,
} from '@/features/account-settings/lib/clipboard';
import {
  buildPatCodexToml,
  buildPatMcpConfigJson,
  PAT_SNIPPET_FORMATS,
  PAT_SNIPPET_LABEL,
  PatSnippetFormat,
  type PatSnippetFormatKind,
  resolveMcpServerUrl,
} from '@/features/account-settings/lib/mcp-snippets';
import { Button, cx, Dialog } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const CopyTarget = {
  Token: 'token',
  Config: 'config',
} as const;
type CopyTargetKey = (typeof CopyTarget)[keyof typeof CopyTarget];

export interface PatIssuedDialogProps {
  open: boolean;
  tokenName: string;
  token: string;
  serverUrl?: string;
  onClose: () => void;
}

function FormatTabs({
  format,
  onSelect,
}: {
  format: PatSnippetFormatKind;
  onSelect: (next: PatSnippetFormatKind) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="설정 형식 선택"
      className="inline-flex w-fit rounded-control bg-surface-muted p-1"
    >
      {PAT_SNIPPET_FORMATS.map((item) => {
        const active = item === format;
        return (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(item)}
            className={cx(
              'rounded-sm px-2.5 py-1 text-caption font-medium transition-colors',
              active
                ? 'bg-surface text-text shadow-xs'
                : 'text-text-secondary hover:text-text',
              FOCUS_RING,
            )}
          >
            {PAT_SNIPPET_LABEL[item]}
          </button>
        );
      })}
    </div>
  );
}

function PatConfigSnippet({
  format,
  snippet,
  copied,
  onSelectFormat,
  onCopy,
}: {
  format: PatSnippetFormatKind;
  snippet: string;
  copied: boolean;
  onSelectFormat: (next: PatSnippetFormatKind) => void;
  onCopy: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-caption font-semibold text-text">
          바로 붙여넣기 (수동 헤더 설정)
        </span>
        <Button variant="primary" size="sm" onClick={onCopy}>
          <Copy aria-hidden className="size-3.5" />
          {copied ? '복사됨' : '설정 복사'}
        </Button>
      </div>
      <FormatTabs format={format} onSelect={onSelectFormat} />
      <pre className="overflow-x-auto rounded-control border border-border-subtle bg-surface-subtle p-3 font-mono text-caption text-text">
        {snippet}
      </pre>
      <p className="text-caption text-text-tertiary">
        헤드리스 · CI 또는 수동 헤더 설정이 필요한 환경에서 클라이언트 형식(JSON
        또는 Codex ~/.codex/config.toml)에 맞게 붙여 넣으세요.
      </p>
    </div>
  );
}

function TokenRow({
  token,
  copied,
  onCopy,
}: {
  token: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-control border border-border bg-surface-subtle p-2.5">
      <code className="flex-1 break-all font-mono text-body-sm text-text">
        {token}
      </code>
      <Button variant="secondary" size="sm" onClick={onCopy}>
        <Copy aria-hidden className="size-3.5" />
        {copied ? '복사됨' : '복사'}
      </Button>
    </div>
  );
}

/** H03 토큰 발급 완료 모달 (1회 표시 경고 + JSON/Codex TOML 복사 포함) */
export function PatIssuedDialog({
  open,
  tokenName,
  token,
  serverUrl,
  onClose,
}: PatIssuedDialogProps) {
  const [format, setFormat] = useState<PatSnippetFormatKind>(
    PatSnippetFormat.Json,
  );
  const [copiedKey, setCopiedKey] = useState<CopyTargetKey | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const mcpUrl = serverUrl ?? resolveMcpServerUrl();
  const snippet =
    format === PatSnippetFormat.Toml
      ? buildPatCodexToml(mcpUrl, token)
      : buildPatMcpConfigJson(mcpUrl, token);

  const handleCopy = async (key: CopyTargetKey, value: string) => {
    const ok = await copyToClipboard(value);
    setCopyFailed(!ok);
    setCopiedKey(ok ? key : null);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="토큰 발급 완료"
      description={`${tokenName} 토큰이 생성되었습니다.`}
      size="medium"
      footer={<Button onClick={onClose}>확인</Button>}
    >
      <div className="flex flex-col gap-3">
        <TokenRow
          token={token}
          copied={copiedKey === CopyTarget.Token}
          onCopy={() => void handleCopy(CopyTarget.Token, token)}
        />
        <p className="text-caption font-medium text-status-warning-fg">
          이 토큰은 다시 표시되지 않습니다. 지금 복사해 안전한 곳에 보관하세요.
        </p>
        {copyFailed && (
          <p role="alert" className="text-caption text-text-danger">
            {COPY_FAILED_MESSAGE}
          </p>
        )}
        <PatConfigSnippet
          format={format}
          snippet={snippet}
          copied={copiedKey === CopyTarget.Config}
          onSelectFormat={(next) => {
            setFormat(next);
            setCopiedKey((prev) => (prev === CopyTarget.Config ? null : prev));
          }}
          onCopy={() => void handleCopy(CopyTarget.Config, snippet)}
        />
      </div>
    </Dialog>
  );
}
