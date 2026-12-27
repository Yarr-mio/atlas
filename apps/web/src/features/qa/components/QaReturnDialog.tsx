import { QA_COMPLETION_MEMO_MAX } from '@polaris/schema';
import { useState } from 'react';
import { QaDialog } from '@/features/qa/components/QaDialog';
import { errorMessage } from '@/shared/api-client';
import { Button, TextArea } from '@/ui';

const TITLE = '되돌리기';
const REASON_LABEL = '이유 (선택)';
const REASON_HELP = '2차 테스트로 돌아가고, 완료를 요청한 담당자에게 알립니다.';
const RETURN_FAILED = '되돌리지 못했습니다.';

/** 확인 대기를 되돌리는 이유 입력, 비워도 가능 */
export function QaReturnDialog({
  pending,
  error,
  onClose,
  onSubmit,
}: {
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (memo: string) => void;
}) {
  const [memo, setMemo] = useState('');
  return (
    <QaDialog
      open
      onClose={onClose}
      title={TITLE}
      size="medium"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button disabled={pending} onClick={() => onSubmit(memo.trim())}>
            {TITLE}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <TextArea
          label={REASON_LABEL}
          value={memo}
          maxLength={QA_COMPLETION_MEMO_MAX}
          help={REASON_HELP}
          onChange={(event) => setMemo(event.currentTarget.value)}
        />
        {Boolean(error) && (
          <p role="alert" className="text-body-sm text-text-danger">
            {errorMessage(error, RETURN_FAILED)}
          </p>
        )}
      </div>
    </QaDialog>
  );
}
