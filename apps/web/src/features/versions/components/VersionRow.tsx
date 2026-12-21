import { isApproved, type VersionItem, versionName } from '@polaris/schema';
import { GitBranch } from 'lucide-react';
import { useState } from 'react';
import { ApprovalBadge } from '@/features/versions/components/ApprovalBadge';
import { VersionNoteForm } from '@/features/versions/components/VersionNoteForm';
import { VersionNoteView } from '@/features/versions/components/VersionNoteView';
import { VersionRowActions } from '@/features/versions/components/VersionRowActions';
import { approvalRecordText } from '@/features/versions/lib/approval-display';
import { versionTime } from '@/features/versions/lib/version-time';
import { Badge } from '@/ui';

/** 버전 목록 한 행(C13 · CD-28): 번호 · "현재" · 승인 배지 · 시각 · 만든 사람 / 무엇 · 왜 / 승인 기록. 확인 n/m(W12)은 아직 없다 */
export function VersionRow({
  documentId,
  version,
  first,
}: {
  documentId: string;
  version: VersionItem;
  /** 첫 태그(가장 작은 번호). 노트가 선택이다 */
  first: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const record = approvalRecordText(version.approval);
  return (
    <li
      aria-label={versionName(version.label)}
      className="group flex flex-col gap-2 border-t border-border-subtle py-4"
    >
      <div className="flex min-h-7 items-center gap-2">
        <GitBranch aria-hidden className="size-4 shrink-0 text-icon-subtle" />
        <span className="text-body font-semibold text-text">
          {versionName(version.label)}
        </span>
        {version.current && <Badge tone="info">현재</Badge>}
        <ApprovalBadge approved={isApproved(version.approval)} />
        <span className="text-caption text-text-tertiary">
          {versionTime(version.createdAt)} · {version.createdBy.name}
        </span>
        <VersionRowActions
          documentId={documentId}
          version={version}
          onEditNote={editing ? undefined : () => setEditing(true)}
        />
      </div>
      {editing ? (
        <VersionNoteForm
          documentId={documentId}
          version={version}
          first={first}
          onDone={() => setEditing(false)}
        />
      ) : (
        <VersionNoteView version={version} first={first} />
      )}
      {record !== null && (
        <p className="pl-6 text-caption text-text-tertiary">{record}</p>
      )}
    </li>
  );
}
