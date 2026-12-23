import type { VersionItem } from '@polaris/schema';
import type { ReactNode } from 'react';
import { CompareAction } from '@/features/versions/components/CompareAction';
import { ApproveAction } from '@/features/versions/components/ApproveAction';
import { EditNoteAction } from '@/features/versions/components/EditNoteAction';
import { RestoreAction } from '@/features/versions/components/RestoreAction';

export interface VersionRowActionsProps {
  documentId: string;
  version: VersionItem;
  /** 노트 수정을 연다. 고치는 중이면 없다 */
  onEditNote: (() => void) | undefined;
  /** 버튼 앞에 둘 것: 확인 n/m 배지 */
  children?: ReactNode;
}

/**
 * 버전 행의 동작 버튼 자리(C13). 버튼마다 자기 상태를 가진 파일 하나이고 `{ documentId, version }`을 받는다.
 * 순서: CompareAction(W09-03) · RestoreAction(W09-04) · ApproveAction(W09-05) · EditNoteAction
 */
export function VersionRowActions({
  documentId,
  version,
  onEditNote,
  children,
}: VersionRowActionsProps) {
  return (
    <div className="ml-auto flex shrink-0 items-center gap-1">
      {children}
      <CompareAction documentId={documentId} version={version} />
      <RestoreAction documentId={documentId} version={version} />
      <ApproveAction documentId={documentId} version={version} />
      <EditNoteAction version={version} onEdit={onEditNote} />
    </div>
  );
}
