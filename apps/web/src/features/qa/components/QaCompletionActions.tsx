import { type QaCase, QaCaseStatus } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { QaCompletionDialog } from '@/features/qa/components/QaCompletionDialog';
import { useCanEditQa } from '@/features/qa/hooks/use-can-edit-qa';
import {
  type QaCompletionScope,
  useQaCompletionActions,
} from '@/features/qa/hooks/use-qa-completion';
import { canRequestCompletion } from '@/features/qa/lib/completion';
import { errorMessage } from '@/shared/api-client';
import { meQuery } from '@/shared/query/me-query';
import { Button } from '@/ui';

const SETTLE_FAILED = '완료 확인을 처리하지 못했습니다.';

/** 담당자의 완료 요청 버튼과 창 */
function RequestAction({ scope }: { scope: QaCompletionScope }) {
  const [open, setOpen] = useState(false);
  const { request } = useQaCompletionActions(scope);
  const close = () => {
    setOpen(false);
    request.reset();
  };
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        완료 요청
      </Button>
      {open && (
        <QaCompletionDialog
          scope={scope}
          pending={request.isPending}
          error={request.error}
          onClose={close}
          onSubmit={(memo) => request.mutate(memo, { onSuccess: close })}
        />
      )}
    </>
  );
}

/** 확인 대기의 되돌리기와 확인, qa.edit 권한이 있는 팀원 누구나 */
function SettleActions({ scope }: { scope: QaCompletionScope }) {
  const { settle } = useQaCompletionActions(scope);
  return (
    <>
      {settle.error && (
        <p role="alert" className="text-caption text-text-danger">
          {errorMessage(settle.error, SETTLE_FAILED)}
        </p>
      )}
      <Button
        size="sm"
        variant="secondary"
        disabled={settle.isPending}
        onClick={() => settle.mutate('return')}
      >
        되돌리기
      </Button>
      <Button
        size="sm"
        leadingIcon={<Check aria-hidden />}
        disabled={settle.isPending}
        onClick={() => settle.mutate('confirm')}
      >
        확인
      </Button>
    </>
  );
}

/** 상세 머리 오른쪽의 완료 절차 버튼 */
export function QaCompletionActions({
  item,
  scope,
}: {
  item: QaCase;
  scope: QaCompletionScope;
}) {
  const meId = useQuery(meQuery).data?.id;
  const canEdit = useCanEditQa(scope.ws);
  if (!canEdit) {
    return null;
  }
  const waiting = item.status === QaCaseStatus.enum.awaiting_confirmation;
  if (!waiting && !canRequestCompletion(meId, item)) {
    return null;
  }
  return (
    <div className="ml-auto flex items-center gap-2.5">
      {waiting ? (
        <SettleActions scope={scope} />
      ) : (
        <RequestAction scope={scope} />
      )}
    </div>
  );
}
