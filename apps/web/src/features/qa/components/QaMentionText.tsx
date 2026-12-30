import { Fragment } from 'react';
import type { QaTcMentionView } from '@/features/qa/lib/qa-tc-mention';
import { LinkedText } from '@/shared/linked-text';
import { PersonTag } from '@/shared/person-tag';

/** 글 사이의 멘션을 담당자 태그로 바꿔 표시 */
export function QaMentionText({
  view,
  linked = false,
}: {
  view: QaTcMentionView;
  /** 웹 주소도 링크로 표시 */
  linked?: boolean;
}) {
  const plain = (start?: number, end?: number) => {
    const text = view.text.slice(start, end);
    return linked ? <LinkedText text={text} /> : text;
  };
  const starts = [0, ...view.mentions.map(({ end }) => end)];
  return (
    <>
      {view.mentions.map((mention, index) => (
        <Fragment key={`${mention.userId}-${index}`}>
          {plain(starts[index], mention.start)}
          <PersonTag name={mention.name} />
        </Fragment>
      ))}
      {plain(starts.at(-1))}
    </>
  );
}
