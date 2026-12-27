import {
  QA_COMPLETION_MEMO_MAX,
  type QaCompletion,
  qaCompletionMet,
} from '@polaris/schema';
import { useState } from 'react';
import { QaDialog } from '@/features/qa/components/QaDialog';
import { QaCompletionConditions } from '@/features/qa/components/QaCompletionConditions';
import {
  type QaCompletionScope,
  useQaCompletion,
} from '@/features/qa/hooks/use-qa-completion';
import { errorMessage } from '@/shared/api-client';
import { Button, Skeleton, TextArea } from '@/ui';

const TITLE = '완료 요청';
const MEMO_LABEL = '남은 문제';
const MEMO_REQUIRED = '완료 조건을 채우지 못해 남은 문제를 적어야 합니다.';
const LOAD_FAILED = '완료 조건을 불러오지 못했습니다.';
const REQUEST_FAILED = '완료를 요청하지 못했습니다.';

function ErrorText({ children }: { children: string }) {
  return (
    <p role="alert" className="text-body-sm text-text-danger">
      {children}
    </p>
  );
}

function requestReady(
  completion: QaCompletion | undefined,
  memo: string,
): boolean {
  return (
    completion !== undefined &&
    (qaCompletionMet(completion) || memo.trim() !== '')
  );
}

/** L09-2 완료 조건 확인과 남은 문제 입력, 조건을 못 채우면 메모 필수 */
export function QaCompletionDialog({
  scope,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  scope: QaCompletionScope;
  pending: boolean;
  error: unknown;
  onClose: () => void;
  onSubmit: (memo: string) => void;
}) {
  const [memo, setMemo] = useState('');
  const { data, error: loadError } = useQaCompletion(scope);
  const unmet = data !== undefined && !qaCompletionMet(data);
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
          <Button
            disabled={pending || !requestReady(data, memo)}
            onClick={() => onSubmit(memo.trim())}
          >
            {TITLE}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {data && <QaCompletionConditions completion={data} compact />}
        {!data && !loadError && (
          <Skeleton className="h-22 w-full rounded-control" />
        )}
        {!data && loadError && (
          <ErrorText>{errorMessage(loadError, LOAD_FAILED)}</ErrorText>
        )}
        <TextArea
          label={MEMO_LABEL}
          value={memo}
          maxLength={QA_COMPLETION_MEMO_MAX}
          help={unmet ? MEMO_REQUIRED : undefined}
          onChange={(event) => setMemo(event.currentTarget.value)}
        />
        {Boolean(error) && (
          <ErrorText>{errorMessage(error, REQUEST_FAILED)}</ErrorText>
        )}
      </div>
    </QaDialog>
  );
}
