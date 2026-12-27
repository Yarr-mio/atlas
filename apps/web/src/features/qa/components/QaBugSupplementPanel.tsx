import { type QaBugDetail, qaBugSupplemented } from '@polaris/schema';
import { useState } from 'react';
import { QaBugSupplementDialog } from '@/features/qa/components/QaBugSupplementDialog';
import {
  type QaBugScope,
  useQaBugKindActions,
} from '@/features/qa/hooks/use-qa-bug-kind-actions';
import { bugSupplementable } from '@/features/qa/lib/bug-work';
import { errorMessage } from '@/shared/api-client';
import { Button } from '@/ui';

const HINT = '본문을 고치거나 기록을 남기면 다시 올릴 수 있습니다';
const RESUBMIT_FAILED = '다시 올리지 못했습니다.';

/** 보고한 사람의 보완, 본문 고치기와 다시 올리기 */
export function QaBugSupplementPanel({
  item,
  scope,
  userId,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  userId: string;
}) {
  const [open, setOpen] = useState(false);
  const { resubmit } = useQaBugKindActions(scope);
  const reporterId = item.createdBy.userId;
  if (!bugSupplementable({ status: item.status, userId, reporterId })) {
    return null;
  }
  const ready = qaBugSupplemented(item.activities, reporterId);
  return (
    <section className="flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <h2 className="text-body-sm font-semibold text-text">보완</h2>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="flex-1"
          disabled={resubmit.isPending}
          onClick={() => setOpen(true)}
        >
          본문 고치기
        </Button>
        <Button
          className="flex-1"
          disabled={resubmit.isPending || !ready}
          onClick={() => resubmit.mutate()}
        >
          다시 올리기
        </Button>
      </div>
      {!ready && <p className="text-caption text-text-tertiary">{HINT}</p>}
      {resubmit.isError && (
        <p role="alert" className="text-body-sm text-text-danger">
          {errorMessage(resubmit.error, RESUBMIT_FAILED)}
        </p>
      )}
      {open && (
        <QaBugSupplementDialog
          item={item}
          scope={scope}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
