import { isApproved, versionName } from '@polaris/schema';
import { GitBranch } from 'lucide-react';
import { ApprovalBadge } from '@/features/versions/components/ApprovalBadge';
import { NoticeSummaryButton } from '@/features/versions/components/NoticeSummaryButton';
import { VersionRowActions } from '@/features/versions/components/VersionRowActions';
import type {
  ChangeNoticeEvent,
  VersionItem,
} from '@/features/versions/lib/change-notice-contract';
import { versionTime } from '@/features/versions/lib/version-time';
import { Badge } from '@/ui';

export interface VersionRowHeadProps {
  documentId: string;
  version: VersionItem;
  /** 노트 수정을 연다. 고치는 중이면 없다 */
  onEditNote: (() => void) | undefined;
  /** 응답을 펼친 알림 */
  shownNotice: ChangeNoticeEvent | undefined;
  onShowNotice: (event: ChangeNoticeEvent | undefined) => void;
}

/** 버전 행 첫 줄(C13): 번호 · "현재" · 승인 배지 · 시각 · 만든 사람 · 확인 n/m(CD-24) · 동작 버튼 */
export function VersionRowHead({
  documentId,
  version,
  onEditNote,
  shownNotice,
  onShowNotice,
}: VersionRowHeadProps) {
  return (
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
        onEditNote={onEditNote}
      >
        {version.notices.map((summary) => {
          const expanded = summary.event === shownNotice;
          return (
            <NoticeSummaryButton
              key={summary.event}
              label={version.label}
              summary={summary}
              expanded={expanded}
              onToggle={() =>
                onShowNotice(expanded ? undefined : summary.event)
              }
            />
          );
        })}
      </VersionRowActions>
    </div>
  );
}
