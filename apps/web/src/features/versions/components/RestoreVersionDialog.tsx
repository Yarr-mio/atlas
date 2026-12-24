import {
  isApproved,
  RESTORE_REASON_MAX_LENGTH,
  type VersionItem,
  type VersionStatus,
  versionName,
} from '@polaris/schema';
import { FileText, GitBranch, TriangleAlert } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { NoticeRecipientsLine } from '@/features/versions/components/NoticeRecipientsLine';
import { ApprovalBadge } from '@/features/versions/components/ApprovalBadge';
import { useRestoreVersion } from '@/features/versions/hooks/use-restore-version';
import {
  RESTORE_DISCARD_WARNING,
  tagKeptText,
  versionNameRo,
} from '@/features/versions/lib/restore-text';
import { versionTime } from '@/features/versions/lib/version-time';
import { Button, Dialog, Input } from '@/ui';

function InfoLine({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <p className="flex items-center gap-2 rounded-card bg-surface-muted px-3 py-2.5 text-body-sm text-text">
      {icon}
      {children}
    </p>
  );
}

const ICON_CLASS = 'size-4 shrink-0 text-icon-subtle';

/** 고른 버전(승인 배지 CD-30) · 변경 중이면 사라진다는 경고(CD-17) · 태그는 남는다는 안내(CD-16) */
function RestoreNotices({
  version,
  status,
}: {
  version: VersionItem;
  status: VersionStatus | undefined;
}) {
  return (
    <>
      <InfoLine icon={<FileText aria-hidden className={ICON_CLASS} />}>
        {`${versionName(version.label)} · ${versionTime(version.createdAt)} · ${version.createdBy.name}`}
        <ApprovalBadge approved={isApproved(version.approval)} />
      </InfoLine>
      {status?.changing && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-card bg-status-warning-bg px-3 py-2.5 text-body-sm text-status-warning-fg"
        >
          <TriangleAlert aria-hidden className="size-4 shrink-0" />
          {RESTORE_DISCARD_WARNING}
        </p>
      )}
      {status?.currentLabel && (
        <InfoLine icon={<GitBranch aria-hidden className={ICON_CLASS} />}>
          {tagKeptText(status.currentLabel)}
        </InfoLine>
      )}
    </>
  );
}

export interface RestoreVersionDialogProps {
  documentId: string;
  version: VersionItem;
  status: VersionStatus | undefined;
  onClose: () => void;
}

/**
 * 버전 복원 확인 창(C15-3 · CD-16 ~ CD-18): 고른 버전 · 변경 중이면 사라진다는 경고 · 태그는 남는다는 안내,
 * 복원 사유 한 줄(선택) · 알림 받을 사람(CD-25)
 */
export function RestoreVersionDialog({
  documentId,
  version,
  status,
  onClose,
}: RestoreVersionDialogProps) {
  const [reason, setReason] = useState('');
  const restore = useRestoreVersion(documentId, version.id, onClose);
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${versionNameRo(version.label)} 복원할까요?`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            disabled={restore.busy}
            onClick={() => restore.submit({ reason })}
          >
            복원
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <RestoreNotices version={version} status={status} />
        <Input
          className="mt-2"
          label="복원 사유 (선택)"
          placeholder={`예: 출시 범위를 ${versionNameRo(version.label)} 되돌림`}
          value={reason}
          maxLength={RESTORE_REASON_MAX_LENGTH}
          onChange={(event) => setReason(event.target.value)}
        />
        <div className="mt-1">
          <NoticeRecipientsLine
            documentId={documentId}
            query={{ event: 'restore', versionId: version.id }}
          />
        </div>
        {restore.message && (
          <p role="alert" className="text-body-sm text-text-danger">
            {restore.message}
          </p>
        )}
      </div>
    </Dialog>
  );
}
