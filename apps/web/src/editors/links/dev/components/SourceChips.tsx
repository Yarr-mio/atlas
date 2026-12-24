import type { LinkTarget } from '@polaris/schema';
import { FollowLink } from '@/editors/links/components/FollowLink';
import { sourceName } from '@/editors/links/dev/lib/contract-sources';
import { DELETED_LABEL } from '@/editors/links/lib/link-labels';
import { targetKey } from '@/editors/links/lib/link-rows';
import { Badge, type BadgeProps } from '@/ui';

/** 좁은 패널에서는 긴 이름을 줄인다 */
function Chip({ name, tone }: { name: string; tone: BadgeProps['tone'] }) {
  return (
    <Badge tone={tone} className="max-w-full px-2" title={name}>
      <span className="truncate">{name}</span>
    </Badge>
  );
}

/**
 * 엔드포인트 · 테이블을 이은 기획 항목 칩(D12 · D13). 누르면 그 항목으로 간다(TR-2).
 * 지운 항목은 "삭제된 항목"과 마지막 이름만 보이고 이동하지 않는다(TR-5)
 */
export function SourceChips({ sources }: { sources: readonly LinkTarget[] }) {
  return (
    <ul aria-label="이어진 기획 항목" className="flex flex-wrap gap-2">
      {sources.map((source) => (
        <li
          key={targetKey(source.documentId, source.itemKey)}
          className="flex max-w-full"
        >
          {source.deleted ? (
            <Chip
              tone="neutral"
              name={`${DELETED_LABEL} · ${sourceName(source)}`}
            />
          ) : (
            <FollowLink
              destination={source}
              className="flex max-w-full rounded-full hover:underline"
            >
              <Chip tone="review" name={sourceName(source)} />
            </FollowLink>
          )}
        </li>
      ))}
    </ul>
  );
}
