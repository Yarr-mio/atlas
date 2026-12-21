import { type VersionItem, versionName } from '@polaris/schema';
import { useState } from 'react';
import { useVersionApproval } from '@/features/versions/hooks/use-version-approval';
import { approvedText } from '@/features/versions/lib/approval-display';
import { Button, Dialog, TextArea } from '@/ui';

const REASON_LABEL = '취소 이유';
const REASON_PLACEHOLDER = '왜 승인을 취소하는지 적어 주세요';

/** 승인 취소 창(C13-5 · CD-33): 이유를 써야 `승인 취소`가 켜진다. 연 동안만 그려 열 때마다 이유를 비운다 */
export function RevokeApprovalDialog({
  documentId,
  version,
  onClose,
}: {
  documentId: string;
  version: VersionItem;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const approval = useVersionApproval(documentId, version.id, onClose);
  const ready = reason.trim().length > 0 && !approval.busy;
  return (
    <Dialog
      open
      size="small"
      onClose={onClose}
      title={`${versionName(version.label)} 승인을 취소할까요?`}
      description={
        version.approval ? approvedText(version.approval) : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            variant="danger"
            disabled={!ready}
            onClick={() => approval.revoke(reason.trim())}
          >
            승인 취소
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <TextArea
          label={REASON_LABEL}
          placeholder={REASON_PLACEHOLDER}
          value={reason}
          rows={3}
          onChange={(event) => setReason(event.target.value)}
        />
        {approval.message && (
          <p role="alert" className="text-body-sm text-text-danger">
            {approval.message}
          </p>
        )}
      </div>
    </Dialog>
  );
}
