import type { QaBugDetail } from '@polaris/schema';
import { useState } from 'react';
import { QaBugReportDialog } from '@/features/qa/components/QaBugReportDialog';
import type { QaBugScope } from '@/features/qa/hooks/use-qa-bug-kind-actions';
import { useQaBug } from '@/features/qa/hooks/use-qa-bugs';
import { formFromReport } from '@/features/qa/lib/bug-form';
import { QA_BUG_DRAFT_READ_FAILED } from '@/features/qa/lib/bug-labels';
import { bugDraftEditable } from '@/features/qa/lib/bug-work';
import { errorMessage } from '@/shared/api-client';
import { Button } from '@/ui';

const HINT = '올리기 전에는 나만 볼 수 있습니다';

/** 내가 쓴 초안 이어서 작성, 목록에서 열 때와 같은 작성 창 */
export function QaBugDraftPanel({
  item,
  scope,
  userId,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  userId: string;
}) {
  const { kind, status, createdBy } = item;
  if (
    !bugDraftEditable({ kind, status, userId, reporterId: createdBy.userId })
  ) {
    return null;
  }
  return <DraftResume scope={scope} />;
}

/** 화면의 상세는 예전 내용일 수 있어 서버에서 새로 읽은 뒤 창 열기 */
function DraftResume({ scope }: { scope: QaBugScope }) {
  const { ws, projectKey, projectId, bugId } = scope;
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string>();
  const draft = useQaBug(ws, projectKey, projectId, open ? bugId : undefined);
  // 읽기 실패 시 요청 취소, 나중에 창이 저절로 열리는 것 방지
  if (open && draft.error && !draft.data) {
    setOpen(false);
    setMessage(errorMessage(draft.error, QA_BUG_DRAFT_READ_FAILED));
  }
  return (
    <section className="flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <h2 className="text-body-sm font-semibold text-text">작성 중</h2>
      <Button
        disabled={open}
        onClick={() => {
          setMessage(undefined);
          setOpen(true);
        }}
      >
        이어서 작성
      </Button>
      <p className="text-caption text-text-tertiary">{HINT}</p>
      {message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {message}
        </p>
      )}
      {open && draft.data && (
        <QaBugReportDialog
          ws={ws}
          projectKey={projectKey}
          projectId={projectId}
          open
          bugId={bugId}
          initial={formFromReport(draft.data)}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
