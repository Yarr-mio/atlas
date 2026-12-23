import type { DevDocRowView } from '@/editors/links/dev/lib/dev-doc-rows';
import { statusChips } from '@/editors/links/dev/lib/status-chips';
import { Badge } from '@/ui';

export const NO_DEV_DOCS_LABEL = '개발 문서 없음';

/** 이은 개발 문서의 상태별 개수 칩(AC-CD-12). 이은 문서가 없으면 "개발 문서 없음" */
export function StatusChips({ docs }: { docs: readonly DevDocRowView[] }) {
  if (docs.length === 0) {
    return (
      <span className="text-caption text-text-tertiary">
        {NO_DEV_DOCS_LABEL}
      </span>
    );
  }
  return (
    <ul aria-label="개발 문서 상태" className="flex flex-wrap gap-1">
      {statusChips(docs).map(({ label, tone, count }) => (
        <li key={label} className="flex">
          <Badge tone={tone}>
            {label} {count}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
