import type { LinkTarget } from '@polaris/schema';
import { FollowLink } from '@/editors/links/components/FollowLink';
import { ANCHOR_KIND_LABEL, targetName } from '@/editors/links/lib/link-labels';

/**
 * 다른 항목에서 들어온 연결 한 줄(TR-3 근거 행): 유형 · "코드 · 이름". 누르면 그 항목으로 간다(TR-2).
 * 연결은 출발 문서에 있어 여기서 풀지 않는다(× 없음)
 */
export function IncomingLinkRow({ source }: { source: LinkTarget }) {
  return (
    <li className="flex items-start gap-3 border-b border-border-subtle px-4 py-3">
      <span className="w-20 shrink-0 text-body-sm text-text-tertiary">
        {ANCHOR_KIND_LABEL[source.kind]}
      </span>
      <FollowLink
        destination={source}
        className="min-w-0 flex-1 text-body-sm text-text hover:underline"
      >
        {targetName(source)}
      </FollowLink>
    </li>
  );
}
