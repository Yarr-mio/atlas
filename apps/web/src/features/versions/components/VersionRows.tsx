import { VersionRow } from '@/features/versions/components/VersionRow';
import { useVersionList } from '@/features/versions/hooks/use-version-list';
import { Skeleton } from '@/ui';

const LOAD_FAILED = '버전 목록을 불러오지 못했습니다.';

/** 버전 행들: 최신 번호가 위(CD-28). 맨 아래 행이 첫 태그다 */
export function VersionRows({ documentId }: { documentId: string }) {
  const { data, isError } = useVersionList(documentId);
  if (isError) {
    return (
      <p role="alert" className="text-body-sm text-text-danger">
        {LOAD_FAILED}
      </p>
    );
  }
  if (!data) {
    return <Skeleton className="h-16 w-full rounded-card" />;
  }
  const lastIndex = data.items.length - 1;
  return (
    <ul aria-label="버전 목록" className="flex flex-col">
      {data.items.map((version, index) => (
        <VersionRow
          key={version.id}
          documentId={documentId}
          version={version}
          first={index === lastIndex}
        />
      ))}
    </ul>
  );
}
