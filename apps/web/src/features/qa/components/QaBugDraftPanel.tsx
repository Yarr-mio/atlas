import type { QaBugDetail } from '@polaris/schema';
import { useState } from 'react';
import { QaBugReportDialog } from '@/features/qa/components/QaBugReportDialog';
import type { QaBugScope } from '@/features/qa/hooks/use-qa-bug-kind-actions';
import { formFromReport } from '@/features/qa/lib/bug-form';
import { bugDraftEditable } from '@/features/qa/lib/bug-work';
import { Button } from '@/ui';

const HINT = '올리기 전에는 나만 볼 수 있습니다';

/** 내가 쓴 초안 이어서 작성, 목록에서 열 때와 같은 작성 모달 */
export function QaBugDraftPanel({
  item,
  scope,
  userId,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  userId: string;
}) {
  const [open, setOpen] = useState(false);
  const { kind, status, createdBy } = item;
  if (
    !bugDraftEditable({ kind, status, userId, reporterId: createdBy.userId })
  ) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <h2 className="text-body-sm font-semibold text-text">작성 중</h2>
      <Button onClick={() => setOpen(true)}>이어서 작성</Button>
      <p className="text-caption text-text-tertiary">{HINT}</p>
      {open && (
        <QaBugReportDialog
          ws={scope.ws}
          projectKey={scope.projectKey}
          projectId={scope.projectId}
          open
          bugId={item.id}
          initial={formFromReport(item)}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
