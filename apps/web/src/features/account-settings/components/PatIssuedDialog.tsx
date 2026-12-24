import { Copy } from 'lucide-react';
import { useState } from 'react';
import {
  buildPatMcpConfigJson,
  resolveMcpServerUrl,
} from '@/features/account-settings/lib/mcp-snippets';
import { Button, Dialog } from '@/ui';

export interface PatIssuedDialogProps {
  open: boolean;
  tokenName: string;
  token: string;
  serverUrl?: string;
  onClose: () => void;
}

function McpJsonSnippet({
  config,
  copied,
  onCopy,
}: {
  config: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-caption font-semibold text-text">
          바로 붙여넣기 (MCP 설정 JSON)
        </span>
        <Button variant="primary" size="sm" onClick={onCopy}>
          <Copy aria-hidden className="size-3.5" />
          {copied ? '복사됨' : '설정 복사'}
        </Button>
      </div>
      <pre className="overflow-x-auto rounded-control border border-border-subtle bg-surface-subtle p-3 font-mono text-caption text-text">
        {config}
      </pre>
      <p className="text-caption text-text-tertiary">
        Cursor · Codex · Gemini CLI 등 OAuth 미지원 클라이언트 설정 파일에
        그대로 붙여 넣으세요.
      </p>
    </div>
  );
}

/** H03 토큰 발급 완료 모달 (1회 표시 경고 + 완성형 MCP JSON 복사 포함) */
export function PatIssuedDialog({
  open,
  tokenName,
  token,
  serverUrl,
  onClose,
}: PatIssuedDialogProps) {
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const mcpConfig = buildPatMcpConfigJson(
    serverUrl ?? resolveMcpServerUrl(),
    token,
  );

  const copyText = async (value: string, mark: (done: boolean) => void) => {
    await navigator.clipboard?.writeText(value);
    mark(true);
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
        <div className="flex items-center gap-2 rounded-control border border-border bg-surface-subtle p-2.5">
          <code className="flex-1 break-all font-mono text-body-sm text-text">
            {token}
          </code>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void copyText(token, setCopiedToken)}
          >
            <Copy aria-hidden className="size-3.5" />
            {copiedToken ? '복사됨' : '복사'}
          </Button>
        </div>
        <p className="text-caption font-medium text-status-warning-fg">
          이 토큰은 다시 표시되지 않습니다. 지금 복사해 안전한 곳에 보관하세요.
        </p>
        <McpJsonSnippet
          config={mcpConfig}
          copied={copiedConfig}
          onCopy={() => void copyText(mcpConfig, setCopiedConfig)}
        />
      </div>
    </Dialog>
  );
}
