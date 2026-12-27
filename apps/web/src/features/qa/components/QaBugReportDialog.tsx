import { QaBugIntent } from '@polaris/schema';
import { useRef, useState } from 'react';
import { QaDialog } from '@/features/qa/components/QaDialog';
import {
  nextBugKind,
  QA_BUG_FORM_ID,
  QaBugReportForm,
} from '@/features/qa/components/QaBugReportForm';
import { useKeepDialogOnPopoverEsc } from '@/features/qa/hooks/use-keep-dialog-on-popover-esc';
import { useSaveQaBug } from '@/features/qa/hooks/use-qa-bugs';
import {
  bugWriteInput,
  draftReady,
  submitReady,
  type QaBugForm,
} from '@/features/qa/lib/bug-form';
import { QA_BUG_MODAL_TITLE } from '@/features/qa/lib/bug-labels';
import { errorMessage } from '@/shared/api-client';
import { Button } from '@/ui';

export interface QaBugReportDialogProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  open: boolean;
  bugId?: string;
  initial: QaBugForm;
  onClose: () => void;
  /** 올리기 성공 뒤 실행, 임시 저장은 제외 */
  onSubmitted?: () => void;
}

function saveBug(input: {
  form: QaBugForm;
  intent: QaBugIntent;
  bugId: string | undefined;
  pending: boolean;
  mutate: ReturnType<typeof useSaveQaBug>['mutate'];
  onClose: () => void;
  onSubmitted: (() => void) | undefined;
  setMessage: (message: string | undefined) => void;
}) {
  if (input.pending) {
    return;
  }
  const blocked = saveMessage(input.form, input.intent);
  if (blocked) {
    input.setMessage(blocked);
    return;
  }
  input.setMessage(undefined);
  input.mutate(
    { bugId: input.bugId, body: bugWriteInput(input.form, input.intent) },
    {
      onSuccess: () => {
        input.onClose();
        if (input.intent === QaBugIntent.enum.submit) {
          input.onSubmitted?.();
        }
      },
      onError: (error) =>
        input.setMessage(errorMessage(error, '리포트를 저장하지 못했습니다.')),
    },
  );
}

function saveMessage(form: QaBugForm, intent: QaBugIntent): string | undefined {
  if (intent === QaBugIntent.enum.draft && !draftReady(form)) {
    return '제목을 입력해 주세요.';
  }
  if (intent === QaBugIntent.enum.submit && !submitReady(form)) {
    return '제목, 기능 영역, 심각도를 입력해 주세요.';
  }
  return undefined;
}

/** 버그 리포트 작성 모달 */
export function QaBugReportDialog({
  ws,
  projectKey,
  projectId,
  open,
  bugId,
  initial,
  onClose,
  onSubmitted,
}: QaBugReportDialogProps) {
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState<string>();
  const composingRef = useRef(false);
  const save = useSaveQaBug(ws, projectKey, projectId);
  useKeepDialogOnPopoverEsc(open);
  const change = (patch: Partial<QaBugForm>) =>
    setForm((current) => ({ ...current, ...patch }));

  const submit = (intent: QaBugIntent) =>
    saveBug({
      form,
      intent,
      bugId,
      pending: save.isPending,
      mutate: save.mutate,
      onClose,
      onSubmitted,
      setMessage,
    });

  return (
    <QaDialog
      open={open}
      onClose={onClose}
      title={QA_BUG_MODAL_TITLE[form.kind]}
      size="wide"
      footer={
        <DialogActions
          pending={save.isPending}
          onDraft={() => submit(QaBugIntent.enum.draft)}
        />
      }
    >
      <QaBugReportForm
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        open={open}
        form={form}
        message={message}
        composingRef={composingRef}
        onChange={change}
        onKind={(kind) => setForm((current) => nextBugKind(current, kind))}
        onSubmit={() => submit(QaBugIntent.enum.submit)}
      />
    </QaDialog>
  );
}

function DialogActions({
  pending,
  onDraft,
}: {
  pending: boolean;
  onDraft: () => void;
}) {
  return (
    <>
      <Button variant="secondary" disabled={pending} onClick={onDraft}>
        임시 저장
      </Button>
      <Button type="submit" form={QA_BUG_FORM_ID} disabled={pending}>
        올리기
      </Button>
    </>
  );
}
