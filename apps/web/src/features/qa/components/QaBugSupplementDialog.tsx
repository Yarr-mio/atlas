import type { QaBugDetail } from '@polaris/schema';
import { useRef, useState } from 'react';
import {
  QA_BUG_FORM_ID,
  QaBugReportForm,
} from '@/features/qa/components/QaBugReportForm';
import { useKeepDialogOnPopoverEsc } from '@/features/qa/hooks/use-keep-dialog-on-popover-esc';
import {
  type QaBugScope,
  useQaBugKindActions,
} from '@/features/qa/hooks/use-qa-bug-kind-actions';
import {
  bugSupplementInput,
  formFromReport,
  submitReady,
  type QaBugForm,
} from '@/features/qa/lib/bug-form';
import { errorMessage } from '@/shared/api-client';
import { Button, Dialog } from '@/ui';

const REQUIRED = '제목, 기능 영역, 심각도를 입력해 주세요.';
const SAVE_FAILED = '본문을 저장하지 못했습니다.';

/** 본문 고치기, 작성 모달과 같은 칸 */
export function QaBugSupplementDialog({
  item,
  scope,
  onClose,
}: {
  item: QaBugDetail;
  scope: QaBugScope;
  onClose: () => void;
}) {
  const [initial] = useState(() => formFromReport(item));
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState<string>();
  const composingRef = useRef(false);
  const { supplement } = useQaBugKindActions(scope);
  useKeepDialogOnPopoverEsc(true);
  const change = (patch: Partial<QaBugForm>) =>
    setForm((current) => ({ ...current, ...patch }));
  const submit = () => {
    if (supplement.isPending) {
      return;
    }
    if (!submitReady(form)) {
      setMessage(REQUIRED);
      return;
    }
    setMessage(undefined);
    supplement.mutate(bugSupplementInput(form, initial), {
      onSuccess: onClose,
      onError: (error) => setMessage(errorMessage(error, SAVE_FAILED)),
    });
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="본문 고치기"
      size="wide"
      footer={<SaveActions pending={supplement.isPending} onClose={onClose} />}
    >
      <QaBugReportForm
        ws={scope.ws}
        projectKey={scope.projectKey}
        projectId={scope.projectId}
        open
        form={form}
        message={message}
        composingRef={composingRef}
        onChange={change}
        onKind={() => undefined}
        onSubmit={submit}
        supplement
      />
    </Dialog>
  );
}

function SaveActions({
  pending,
  onClose,
}: {
  pending: boolean;
  onClose: () => void;
}) {
  return (
    <>
      <Button variant="secondary" onClick={onClose}>
        취소
      </Button>
      <Button type="submit" form={QA_BUG_FORM_ID} disabled={pending}>
        저장
      </Button>
    </>
  );
}
