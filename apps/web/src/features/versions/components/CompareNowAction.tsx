import { useState } from 'react';
import { VersionCompareDialog } from '@/features/versions/components/VersionCompareDialog';
import { useVersionList } from '@/features/versions/hooks/use-version-list';
import { currentToNowSides } from '@/features/versions/lib/compare-view';
import { Button } from '@/ui';

/** 버전 목록 맨 위 줄의 `지금과 비교`(C13 → C15-2): 현재 버전 → 지금. 변경 중일 때만 그린다 */
export function CompareNowAction({
  documentId,
  changing,
}: {
  documentId: string;
  changing: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { data } = useVersionList(documentId);
  const sides = currentToNowSides(data?.items ?? []);
  if (!changing || !sides) {
    return null;
  }
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        지금과 비교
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
