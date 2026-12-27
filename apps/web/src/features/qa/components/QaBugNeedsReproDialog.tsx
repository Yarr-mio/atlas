import {
  type NeedsReproQaBugInput,
  QA_BUG_REPRO_REASON_LABEL,
  QaBugReproReason,
} from '@polaris/schema';
import { useState } from 'react';
import { QaBugSegment } from '@/features/qa/components/QaBugSegment';
import { Button, Dialog, TextArea } from '@/ui';

const REASON_OPTIONS = QaBugReproReason.options.map((value) => ({
  value,
  label: QA_BUG_REPRO_REASON_LABEL[value],
}));

/** 재현 불가와 정보 부족 고르기, 필요한 것 입력 */
export function QaBugNeedsReproDialog({
  open,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  pending: boolean;
  onClose: () => void;
  onSubmit: (input: NeedsReproQaBugInput) => void;
}) {
  const [reason, setReason] = useState<QaBugReproReason | ''>('');
  const [memo, setMemo] = useState('');
  const submit = () => {
    if (reason !== '') {
      onSubmit({ reason, memo: memo.trim() });
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="재현 필요로 돌려보내기"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            disabled={pending || reason === '' || memo.trim() === ''}
            onClick={submit}
          >
            돌려보내기
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <span className="text-body-sm font-medium text-text">이유</span>
          <QaBugSegment
            label="이유"
            value={reason}
            options={REASON_OPTIONS}
            onChange={setReason}
            className="w-62"
          />
        </div>
        <TextArea
          label="필요한 것"
          value={memo}
          onChange={(event) => setMemo(event.currentTarget.value)}
        />
      </div>
    </Dialog>
  );
}
