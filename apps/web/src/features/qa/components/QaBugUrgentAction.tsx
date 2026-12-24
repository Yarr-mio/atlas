import type { QaBugDetail } from '@polaris/schema';
import { useState } from 'react';
import {
  type QaBugScope,
  useQaBugKindActions,
} from '@/features/qa/hooks/use-qa-bug-kind-actions';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog, TextArea } from '@/ui';

const TITLE = '긴급 조치 기록';
const SAVE_FAILED = '긴급 조치를 저장하지 못했습니다.';

/** 담당 개발자의 긴급 조치 기록, 저장하면 수정 중 */
export function QaBugUrgentAction({
  item,
  scope,
  pending,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  pending: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        className="flex-1"
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        {TITLE}
      </Button>
      {open && (
        <UrgentDialog
          initial={item.urgentAction ?? ''}
          scope={scope}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function UrgentDialog({
  initial,
  scope,
  onClose,
}: {
  initial: string;
  scope: QaBugScope;
  onClose: () => void;
}) {
  const [action, setAction] = useState(initial);
  const { urgentAction } = useQaBugKindActions(scope);
  const value = action.trim();
  return (
    <Dialog
      open
      onClose={onClose}
      title={TITLE}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            disabled={
              urgentAction.isPending || value === '' || value === initial
            }
            onClick={() =>
              urgentAction.mutate({ action: value }, { onSuccess: onClose })
            }
          >
            기록
          </Button>
        </>
      }
    >
      <TextArea
        label="긴급 조치"
        value={action}
        error={
          urgentAction.isError
            ? errorMessage(urgentAction.error, SAVE_FAILED)
            : undefined
        }
        onChange={(event) => setAction(event.currentTarget.value)}
      />
    </Dialog>
  );
}
