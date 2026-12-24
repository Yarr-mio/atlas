import {
  type HoldQaBugInput,
  QA_BUG_HOLD_REASON_LABEL,
  QaBugHoldReason,
} from '@polaris/schema';
import { useState } from 'react';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import { Button, Dialog, TextArea } from '@/ui';

const REASON_OPTIONS = QaBugHoldReason.options.map((value) => ({
  value,
  label: QA_BUG_HOLD_REASON_LABEL[value],
}));

/** L07-4 보류 사유와 메모 입력 */
export function QaBugHoldDialog({
  pending,
  onClose,
  onSubmit,
}: {
  pending: boolean;
  onClose: () => void;
  onSubmit: (input: HoldQaBugInput) => void;
}) {
  const [reason, setReason] = useState<QaBugHoldReason | ''>('');
  const [memo, setMemo] = useState('');
  const submit = () => {
    if (reason !== '') {
      onSubmit({ reason, memo: memo.trim() });
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="보류"
      size="medium"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            disabled={pending || reason === '' || memo.trim() === ''}
            onClick={submit}
          >
            보류
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <span className="text-body-sm font-medium text-text">사유</span>
          <QaBugSegment
            label="사유"
            value={reason}
            options={REASON_OPTIONS}
            onChange={setReason}
            className="w-90 max-w-full"
          />
        </div>
        <TextArea
          label="메모"
          value={memo}
          onChange={(event) => setMemo(event.currentTarget.value)}
        />
      </div>
    </Dialog>
  );
}
