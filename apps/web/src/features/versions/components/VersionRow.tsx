import { versionName } from '@polaris/schema';
import { useEffect, useRef, useState } from 'react';
import { NoticeResponses } from '@/features/versions/components/NoticeResponses';
import { VersionNoteForm } from '@/features/versions/components/VersionNoteForm';
import { VersionNoteView } from '@/features/versions/components/VersionNoteView';
import { VersionRowHead } from '@/features/versions/components/VersionRowHead';
import { approvalRecordText } from '@/features/versions/lib/approval-display';
import type {
  ChangeNoticeEvent,
  VersionItem,
} from '@/features/versions/lib/change-notice-contract';

export interface VersionRowProps {
  documentId: string;
  version: VersionItem;
  /** 첫 태그(가장 작은 번호). 노트가 선택이다 */
  first: boolean;
  /** 처음부터 펼쳐 보일 알림 응답(받은함 일정 영향에서 왔을 때) */
  openedNotice: ChangeNoticeEvent | undefined;
}

/** 버전 목록 한 행(C13 · CD-28): 첫 줄 / 무엇 · 왜 / 승인 기록 / 펼친 알림 응답(C13-2) */
export function VersionRow({
  documentId,
  version,
  first,
  openedNotice,
}: VersionRowProps) {
  const [editing, setEditing] = useState(false);
  const [shownNotice, setShownNotice] = useState(openedNotice);
  const rowRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (openedNotice) {
      rowRef.current?.scrollIntoView({ block: 'center' });
    }
  }, [openedNotice]);
  const shown = version.notices.find(({ event }) => event === shownNotice);
  const record = approvalRecordText(version.approval);
  return (
    <li
      ref={rowRef}
      aria-label={versionName(version.label)}
      className="group flex flex-col gap-2 border-t border-border-subtle py-4"
    >
      <VersionRowHead
        documentId={documentId}
        version={version}
        onEditNote={editing ? undefined : () => setEditing(true)}
        shownNotice={shownNotice}
        onShowNotice={setShownNotice}
      />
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
      {shown && (
        <NoticeResponses
          documentId={documentId}
          version={version}
          summary={shown}
        />
      )}
    </li>
  );
}
