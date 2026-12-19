import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { CompareResult } from '@/features/versions/components/CompareResult';
import { CompareSidePickers } from '@/features/versions/components/CompareSidePickers';
import { useVersionList } from '@/features/versions/hooks/use-version-list';
import type { CompareSides } from '@/features/versions/lib/compare-view';
import { Button, Dialog } from '@/ui';

/**
 * 버전 비교 창(C15-2): 같은 문서의 태그 두 개 또는 태그와 지금을 비교해 바뀐 곳만 보인다(CD-28).
 * 버전 목록 창 위에 열리고 `버전 목록으로 돌아가기`로 닫는다
 */
export function VersionCompareDialog({
  documentId,
  initial,
  onClose,
}: {
  documentId: string;
  initial: CompareSides;
  onClose: () => void;
}) {
  const [sides, setSides] = useState(initial);
  const { data } = useVersionList(documentId);
  return (
    <Dialog open onClose={onClose} size="large" title="버전 비교">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={onClose}>
            <ChevronLeft aria-hidden />
            버전 목록으로 돌아가기
          </Button>
          <CompareSidePickers
            versions={data?.items ?? []}
            sides={sides}
            onChange={setSides}
          />
        </div>
        <CompareResult documentId={documentId} sides={sides} />
      </div>
    </Dialog>
  );
}
