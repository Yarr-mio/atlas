import type { QaBugDetail } from '@polaris/schema';
import { useState } from 'react';
import { QaBugSupplementDialog } from '@/features/qa/components/QaBugSupplementDialog';
import type { QaBugScope } from '@/features/qa/hooks/use-qa-bug-kind-actions';
import { bugBodyEditable } from '@/features/qa/lib/bug-work';
import { Button } from '@/ui';

/** 보고한 사람의 제목과 본문 고치기, 열어 둔 창은 상태가 바뀌어도 입력 유지 */
export function QaBugEditAction({
  item,
  scope,
  userId,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  userId: string;
}) {
  const [open, setOpen] = useState(false);
  const editable = bugBodyEditable({
    kind: item.kind,
    status: item.status,
    userId,
    reporterId: item.createdBy.userId,
  });
  return (
    <>
      {editable && (
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0"
          onClick={() => setOpen(true)}
        >
          본문 고치기
        </Button>
      )}
      {open && (
        <QaBugSupplementDialog
          item={item}
          scope={scope}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
