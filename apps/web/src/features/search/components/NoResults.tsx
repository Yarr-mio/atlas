import { Search } from 'lucide-react';

/** B04: 지금 프로젝트와 다른 프로젝트 모두 결과가 없을 때 */
export function NoResults({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 pt-6 pb-5">
      <Search aria-hidden className="size-6 text-icon-subtle" />
      <p className="text-body-sm font-semibold text-text">
        "{query.trim()}"와 일치하는 결과가 없습니다
      </p>
    </div>
  );
}
