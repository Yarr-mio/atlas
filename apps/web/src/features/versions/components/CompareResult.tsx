import { useState } from 'react';
import { CompareChanges } from '@/features/versions/components/CompareChanges';
import { CompareKindFilter } from '@/features/versions/components/CompareKindFilter';
import { useVersionCompare } from '@/features/versions/hooks/use-version-compare';
import {
  ALL_CHANGES,
  type CompareFilter,
  type CompareSides,
} from '@/features/versions/lib/compare-view';
import { Skeleton } from '@/ui';

const LOAD_FAILED = '비교 결과를 불러오지 못했습니다.';

/** 고른 두 쪽의 비교 결과: 거르기 칩 + 바뀐 곳 */
export function CompareResult({
  documentId,
  sides,
}: {
  documentId: string;
  sides: CompareSides;
}) {
  const { data, isError } = useVersionCompare(documentId, sides);
  const [filter, setFilter] = useState<CompareFilter>(ALL_CHANGES);
  if (isError) {
    return (
      <p role="alert" className="text-body-sm text-text-danger">
        {LOAD_FAILED}
      </p>
    );
  }
  if (!data) {
    return <Skeleton className="h-24 w-full rounded-card" />;
  }
  return (
    <div className="flex flex-col gap-4">
      <CompareKindFilter
        changes={data.changes}
        filter={filter}
        onChange={setFilter}
      />
      <CompareChanges changes={data.changes} filter={filter} />
    </div>
  );
}
