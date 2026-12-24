import type { QaBugDetail } from '@polaris/schema';
import { useState } from 'react';
import { QaBugHoldDialog } from '@/features/qa/components/QaBugHoldDialog';
import { useAssignerActions } from '@/features/qa/hooks/use-qa-bug-detail';
import { bugHoldKind, QA_BUG_HOLD } from '@/features/qa/lib/bug-work';
import { Button, type ButtonProps } from '@/ui';

export interface QaBugHoldProps {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  userId: string;
  pending: boolean;
}

/** 보류 또는 다시 열기 버튼과 보류 창, 권한이 없으면 숨김 */
export function QaBugHoldAction({
  item,
  ws,
  projectKey,
  projectId,
  userId,
  pending,
  button,
}: QaBugHoldProps & { button: Pick<ButtonProps, 'size' | 'className'> }) {
  const [open, setOpen] = useState(false);
  const { hold, reopen } = useAssignerActions(
    ws,
    projectKey,
    projectId,
    item.id,
  );
  const kind = bugHoldKind({
    status: item.status,
    userId,
    assignerId: item.assignedBy?.userId ?? null,
  });
  if (kind === QA_BUG_HOLD.none) {
    return null;
  }
  const disabled = pending || hold.isPending || reopen.isPending;
  if (kind === QA_BUG_HOLD.reopen) {
    return (
      <Button {...button} disabled={disabled} onClick={() => reopen.mutate()}>
        다시 열기
      </Button>
    );
  }
  return (
    <>
      <Button
        variant="secondary"
        {...button}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        보류
      </Button>
      {open && (
        <QaBugHoldDialog
          pending={hold.isPending}
          onClose={() => setOpen(false)}
          onSubmit={(input) =>
            hold.mutate(input, { onSuccess: () => setOpen(false) })
          }
        />
      )}
    </>
  );
}
