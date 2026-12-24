import type { QaBugDetail } from '@polaris/schema';
import { useState } from 'react';
import { QaBugHoldDialog } from '@/features/qa/components/QaBugHoldDialog';
import { useAssignerActions } from '@/features/qa/hooks/use-qa-bug-detail';
import {
  bugHoldKind,
  QA_BUG_HOLD,
  type QaBugHold,
} from '@/features/qa/lib/bug-work';
import { Button } from '@/ui';

interface QaBugAssignerPanelProps {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  userId: string;
  pending: boolean;
}

/** 지정한 사람 영역, 보류와 다시 열기 */
export function QaBugAssignerPanel(props: QaBugAssignerPanelProps) {
  const { item, ws, projectKey, projectId } = props;
  const [open, setOpen] = useState(false);
  const { hold, reopen } = useAssignerActions(
    ws,
    projectKey,
    projectId,
    item.id,
  );
  const kind = bugHoldKind({
    status: item.status,
    userId: props.userId,
    assignerId: item.assignedBy?.userId ?? null,
  });
  if (kind === QA_BUG_HOLD.none) {
    return null;
  }
  const busy =
    props.pending || [hold, reopen].some((action) => action.isPending);
  return (
    <section className="flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <h2 className="text-body-sm font-semibold text-text">
        {item.assignedBy ? '지정한 사람' : '담당 지정 전'}
      </h2>
      <div className="flex gap-2">
        <HoldButton
          kind={kind}
          assigned={item.assignedBy !== null}
          busy={busy}
          onHold={() => setOpen(true)}
          onReopen={() => reopen.mutate()}
        />
      </div>
      {open && (
        <QaBugHoldDialog
          pending={hold.isPending}
          onClose={() => setOpen(false)}
          onSubmit={(input) =>
            hold.mutate(input, { onSuccess: () => setOpen(false) })
          }
        />
      )}
    </section>
  );
}

function HoldButton({
  kind,
  assigned,
  busy,
  onHold,
  onReopen,
}: {
  kind: QaBugHold;
  assigned: boolean;
  busy: boolean;
  onHold: () => void;
  onReopen: () => void;
}) {
  if (kind === QA_BUG_HOLD.reopen) {
    return (
      <Button className="flex-1" disabled={busy} onClick={onReopen}>
        다시 열기
      </Button>
    );
  }
  return (
    <Button
      variant={assigned ? 'primary' : 'secondary'}
      className="flex-1"
      disabled={busy}
      onClick={onHold}
    >
      보류
    </Button>
  );
}
