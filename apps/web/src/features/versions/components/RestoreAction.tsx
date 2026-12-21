import type { VersionItem } from '@polaris/schema';
import { useState } from 'react';
import { RestoreVersionDialog } from '@/features/versions/components/RestoreVersionDialog';
import { useVersionStatus } from '@/features/versions/hooks/use-version-status';
import { versionNameRo } from '@/features/versions/lib/restore-text';
import { Button } from '@/ui';

/** `이 버전으로 복원`(CD-16) 버튼과 확인 창. 현재 버전 행에는 없다 */
export function RestoreAction({
  documentId,
  version,
}: {
  documentId: string;
  version: VersionItem;
}) {
  const [open, setOpen] = useState(false);
  const status = useVersionStatus(documentId);
  if (version.current) {
    return null;
  }
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${versionNameRo(version.label)} 복원`}
        onClick={() => setOpen(true)}
      >
        이 버전으로 복원
      </Button>
      {open && (
        <RestoreVersionDialog
          documentId={documentId}
          version={version}
          status={status}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
