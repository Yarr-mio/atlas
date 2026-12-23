import { type VersionStatus, versionName } from '@polaris/schema';
import { CompareNowAction } from '@/features/versions/components/CompareNowAction';
import { RequestedCompare } from '@/features/versions/components/RequestedCompare';
import { VersionRows } from '@/features/versions/components/VersionRows';
import {
  canTagNewVersion,
  versionSummaryText,
} from '@/features/versions/lib/version-display';
import type { VersionViewRequest } from '@/features/versions/lib/version-view-request';
import { Button, Dialog } from '@/ui';

const NO_VERSION = '버전 없음';

export interface VersionListDialogProps {
  documentId: string;
  documentName: string;
  status: VersionStatus;
  /** 받은함에서 왔으면 함께 보일 비교 · 알림 응답 */
  request: VersionViewRequest | undefined;
  onClose: () => void;
  onNewVersion: () => void;
}

/**
 * 버전 목록 창(C13): 맨 위 줄(지금 상태 + `지금과 비교` · `새 버전`), 그 아래 버전 행.
 * 태그가 없으면 행 없이 맨 위 줄만
 */
export function VersionListDialog({
  documentId,
  documentName,
  status,
  request,
  onClose,
  onNewVersion,
}: VersionListDialogProps) {
  return (
    <Dialog
      open
      onClose={onClose}
      size="large"
      title="버전"
      description={`${documentName} · ${status.currentLabel === null ? NO_VERSION : `현재 ${versionName(status.currentLabel)}`}`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3 rounded-card bg-surface-muted px-4 py-3">
          <p className="flex-1 text-body font-semibold text-text">
            {versionSummaryText(status)}
          </p>
          <CompareNowAction
            documentId={documentId}
            changing={status.changing}
          />
          <Button
            size="sm"
            disabled={!canTagNewVersion(status)}
            onClick={onNewVersion}
          >
            새 버전
          </Button>
        </div>
        {status.tagged && (
          <VersionRows documentId={documentId} request={request} />
        )}
        {request && (
          <RequestedCompare documentId={documentId} request={request} />
        )}
      </div>
    </Dialog>
  );
}
