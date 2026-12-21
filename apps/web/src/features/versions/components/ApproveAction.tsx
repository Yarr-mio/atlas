import { isApproved, type VersionItem, versionName } from '@polaris/schema';
import { useState } from 'react';
import { RevokeApprovalDialog } from '@/features/versions/components/RevokeApprovalDialog';
import { useVersionApproval } from '@/features/versions/hooks/use-version-approval';
import { useVersionList } from '@/features/versions/hooks/use-version-list';
import { Button } from '@/ui';

const NOOP = () => {};

/** 승인(CD-32) · 승인 취소(CD-33) 버튼. 프로젝트의 기획 문서 승인자에게만 보인다(AC-CD-16) */
export function ApproveAction({
  documentId,
  version,
}: {
  documentId: string;
  version: VersionItem;
}) {
  const { data } = useVersionList(documentId);
  const [revoking, setRevoking] = useState(false);
  const approval = useVersionApproval(documentId, version.id, NOOP);
  if (!data?.canApprove) {
    return null;
  }
  const name = versionName(version.label);
  if (!isApproved(version.approval)) {
    return (
      <>
        {approval.message && (
          <span role="alert" className="text-caption text-text-danger">
            {approval.message}
          </span>
        )}
        <Button
          size="sm"
          aria-label={`${name} 승인`}
          disabled={approval.busy}
          onClick={approval.approve}
        >
          승인
        </Button>
      </>
    );
  }
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${name} 승인 취소`}
        onClick={() => setRevoking(true)}
      >
        승인 취소
      </Button>
      {revoking && (
        <RevokeApprovalDialog
          documentId={documentId}
          version={version}
          onClose={() => setRevoking(false)}
        />
      )}
    </>
  );
}
