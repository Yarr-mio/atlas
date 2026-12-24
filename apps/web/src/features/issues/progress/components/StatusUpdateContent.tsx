import {
  type StatusUpdateItem,
  StatusUpdateKind,
  type StatusUpdateLink,
  StatusUpdateLinkKind,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { devDocLink } from '@/features/dev-docs';
import { SystemUpdateContent } from '@/features/issues/progress/components/SystemUpdateContent';
import { DELETED_DOC } from '@/features/issues/progress/lib/related-docs';
import type { IssuesParams } from '@/features/issues/lib/links';

const SEPARATOR = ', ';

export interface StatusUpdateContentProps {
  target: IssuesParams;
  update: StatusUpdateItem;
}

/** 관련 문서 하나: 살아 있는 문서는 누르면 열리고, 지운 문서는 흐리게, 예전에 글로 남긴 것은 글자 그대로 */
function RelatedDoc({
  target,
  link,
}: {
  target: IssuesParams;
  link: StatusUpdateLink;
}) {
  if (link.kind === StatusUpdateLinkKind.Text) {
    return link.text;
  }
  if (link.title === null) {
    return <span className="text-text-tertiary">{DELETED_DOC}</span>;
  }
  return (
    <Link
      {...devDocLink(target, link.devDocId)}
      className="text-text-accent hover:underline"
    >
      {link.title}
    </Link>
  );
}

/** 인계 내용: 다음 할 일은 본문, 주의점 · 마지막 커밋 · 관련 문서는 아래 줄 */
function HandoffDetails({ target, update }: StatusUpdateContentProps) {
  const { blockers, commitSha, links } = update;
  if (!blockers && !commitSha && links.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-0.5 text-body-sm text-text-secondary">
      {blockers && <li>주의점: {blockers}</li>}
      {commitSha && <li>마지막 커밋: {commitSha}</li>}
      {links.length > 0 && (
        <li>
          관련 문서:{' '}
          {links.map((link, index) => (
            // 기록은 추가 전용이라 순서가 바뀌지 않는다
            <span key={index}>
              {index > 0 && SEPARATOR}
              <RelatedDoc target={target} link={link} />
            </span>
          ))}
        </li>
      )}
    </ul>
  );
}

/** 진행 기록 한 항목의 글(E04): 요약, 인계면 그 아래 세부. 줄 틀(배지 · 누가 · 언제)은 타임라인이 그린다 */
export function StatusUpdateContent({
  target,
  update,
}: StatusUpdateContentProps) {
  if (update.kind === StatusUpdateKind.enum.system) {
    return <SystemUpdateContent update={update} />;
  }
  return (
    <>
      <p className="text-body whitespace-pre-wrap text-text">
        {update.summary}
      </p>
      {update.kind === StatusUpdateKind.enum.handoff && (
        <HandoffDetails target={target} update={update} />
      )}
    </>
  );
}
