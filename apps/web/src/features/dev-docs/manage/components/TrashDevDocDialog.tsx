import { TRASH_RETENTION_DAYS } from '@polaris/schema';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { devDocsLink } from '@/features/dev-docs/lib/links';
import type { DevDocTrash } from '@/features/dev-docs/manage/hooks/dev-doc-trash';
import type { DevDocTarget } from '@/features/dev-docs/manage/hooks/use-rename-dev-doc';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog } from '@/ui';

const FAILED = '휴지통으로 옮기지 못했습니다. 다시 시도해 주세요.';

export interface TrashDevDocDialogProps extends DevDocTarget {
  open: boolean;
  /** 확인 창에 보일 파일명 */
  fileName: string;
  trash: DevDocTrash;
  onClose: () => void;
}

/** 휴지통으로 옮기기 확인(W11 결정 4): 옮기면 개발 문서 첫 화면으로 가고 되돌리기 토스트가 뜬다 */
export function TrashDevDocDialog({
  open,
  fileName,
  trash,
  onClose,
  ...target
}: TrashDevDocDialogProps) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const confirm = async () => {
    setBusy(true);
    setMessage(undefined);
    try {
      await trash.move(target.devDocId);
      void navigate(devDocsLink(target));
    } catch (cause) {
      setMessage(errorMessage(cause, FAILED));
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="휴지통으로 옮길까요?"
      description={`휴지통에서 ${TRASH_RETENTION_DAYS}일 안에 되살릴 수 있습니다.`}
      size="small"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => void confirm()}
          >
            휴지통으로 옮기기
          </Button>
        </>
      }
    >
      <p className="rounded-control bg-surface-subtle px-3 py-2.5 text-body-sm break-all text-text">
        {fileName}
      </p>
      {message && (
        <p role="alert" className="mt-2 text-caption text-text-danger">
          {message}
        </p>
      )}
    </Dialog>
  );
}
