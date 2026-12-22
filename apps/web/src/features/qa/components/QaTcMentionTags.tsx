import { Fragment } from 'react';
import type { QaTcMentionView } from '@/features/qa/lib/qa-tc-mention';
import { Avatar } from '@/ui';

function Tag({ name }: { name: string }) {
  return (
    <span
      data-qa-tc-mention-tag=""
      className="inline-flex items-center gap-1 rounded-full bg-surface-muted py-0.5 pr-1.5 pl-0.5 align-middle text-body-sm whitespace-nowrap"
    >
      <Avatar aria-hidden name={name} size={20} />
      {name}
    </span>
  );
}

/** 보기 상태의 담당자 태그 표시 */
export function QaTcMentionTags({
  view,
  multiline,
}: {
  view: QaTcMentionView;
  multiline: boolean;
}) {
  const parts = [];
  let cursor = 0;
  view.mentions.forEach((mention, index) => {
    parts.push(
      <Fragment key={`text-${index}`}>
        {view.text.slice(cursor, mention.start)}
      </Fragment>,
    );
    parts.push(
      <Tag key={`tag-${mention.userId}-${index}`} name={mention.name} />,
    );
    cursor = mention.end;
  });
  parts.push(<Fragment key="tail">{view.text.slice(cursor)}</Fragment>);
  return (
    <div
      aria-hidden
      data-qa-tc-mention-overlay=""
      className={
        multiline
          ? 'pointer-events-none relative min-h-full px-2 py-2 text-body-sm break-words whitespace-pre-wrap text-text'
          : 'pointer-events-none relative min-h-full px-2 py-1 text-body-sm whitespace-pre text-text'
      }
    >
      {parts}
    </div>
  );
}
