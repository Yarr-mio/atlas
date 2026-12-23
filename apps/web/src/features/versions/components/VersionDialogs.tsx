import type { VersionStatus } from '@polaris/schema';
import { NewVersionDialog } from '@/features/versions/components/NewVersionDialog';
import { VersionListDialog } from '@/features/versions/components/VersionListDialog';
import type { VersionDialogsState } from '@/features/versions/hooks/use-version-dialogs';

export interface VersionDialogsProps {
  documentId: string;
  documentName: string;
  status: VersionStatus | undefined;
  unsaved: boolean;
  dialogs: VersionDialogsState;
}

/** 버전 목록(C13)과 새 버전(C13-1) 창. 버전 상태를 받은 뒤에만 연다 */
export function VersionDialogs({
  documentId,
  documentName,
  status,
  unsaved,
  dialogs,
}: VersionDialogsProps) {
  if (!status) {
    return null;
  }
  return (
    <>
      {dialogs.listOpen && (
        <VersionListDialog
          documentId={documentId}
          documentName={documentName}
          status={status}
          request={dialogs.request}
          onClose={dialogs.closeList}
          onNewVersion={dialogs.openTag}
        />
      )}
      {dialogs.tagOpen && (
        <NewVersionDialog
          documentId={documentId}
          documentName={documentName}
          status={status}
          unsaved={unsaved}
          onClose={dialogs.closeTag}
        />
      )}
    </>
  );
}
