import { useState } from 'react';
import { VersionCompareDialog } from '@/features/versions/components/VersionCompareDialog';
import { useVersionList } from '@/features/versions/hooks/use-version-list';
import {
  requestedSides,
  type VersionViewRequest,
} from '@/features/versions/lib/version-view-request';

/** 받은함 기획 변경의 `변경 보기`(C17 → C15-2): 버전 목록 창 위에 그 두 버전의 비교를 한 번 연다 */
export function RequestedCompare({
  documentId,
  request,
}: {
  documentId: string;
  request: VersionViewRequest;
}) {
  const [closed, setClosed] = useState(false);
  const { data } = useVersionList(documentId);
  const sides = requestedSides(data?.items ?? [], request);
  if (closed || !sides) {
    return null;
  }
  return (
    <VersionCompareDialog
      documentId={documentId}
      initial={sides}
      onClose={() => setClosed(true)}
    />
  );
}
