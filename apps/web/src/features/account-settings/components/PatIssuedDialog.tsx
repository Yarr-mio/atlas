import { Copy } from 'lucide-react';
import { useState } from 'react';
import { Button, Dialog } from '@/ui';

export interface PatIssuedDialogProps {
  open: boolean;
  tokenName: string;
  token: string;
  onClose: () => void;
}

/** H03 토큰 발급 완료 모달 (1회 표시 경고 포함) */
export function PatIssuedDialog({
  open,
  tokenName,
  token,
  onClose,
}: PatIssuedDialogProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard?.writeText(token);
    setCopied(true);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="토큰 발급 완료"
      description={`${tokenName} 토큰이 생성되었습니다.`}
      size="small"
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
            onClick={() => void handleCopy()}
          >
            <Copy aria-hidden className="size-3.5" />
            {copied ? '복사됨' : '복사'}
          </Button>
        </div>
        <p className="text-caption font-medium text-status-warning-fg">
          이 토큰은 다시 표시되지 않습니다. 지금 복사해 안전한 곳에 보관하세요.
        </p>
      </div>
    </Dialog>
  );
}
