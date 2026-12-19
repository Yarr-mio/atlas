import { type VersionItem, versionName } from '@polaris/schema';
import { useState } from 'react';
import { VersionCompareDialog } from '@/features/versions/components/VersionCompareDialog';
import { useVersionList } from '@/features/versions/hooks/use-version-list';
import { previousTagSides } from '@/features/versions/lib/compare-view';
import { Button } from '@/ui';

/** 버전 행의 `비교`(C13 → C15-2): 직전 태그 → 이 태그. 첫 태그는 비교할 직전 태그가 없어 그리지 않는다 */
export function CompareAction({
  documentId,
  version,
}: {
  documentId: string;
  version: VersionItem;
}) {
  const [open, setOpen] = useState(false);
  const { data } = useVersionList(documentId);
  const sides = previousTagSides(data?.items ?? [], version.id);
  if (!sides) {
    return null;
  }
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${versionName(version.label)} 비교`}
        onClick={() => setOpen(true)}
      >
        비교
      </Button>
      {open && (
        <VersionCompareDialog
          documentId={documentId}
          initial={sides}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
