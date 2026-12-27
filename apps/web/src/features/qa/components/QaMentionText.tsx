import { Fragment } from 'react';
import type { QaTcMentionView } from '@/features/qa/lib/qa-tc-mention';
import { PersonTag } from '@/shared/person-tag';

/** 글 사이의 멘션을 담당자 태그로 바꿔 표시 */
export function QaMentionText({ view }: { view: QaTcMentionView }) {
  const starts = [0, ...view.mentions.map(({ end }) => end)];
  return (
    <>
      {view.mentions.map((mention, index) => (
        <Fragment key={`${mention.userId}-${index}`}>
          {view.text.slice(starts[index], mention.start)}
          <PersonTag name={mention.name} />
        </Fragment>
      ))}
      {view.text.slice(starts.at(-1))}
    </>
  );
}
