import { QaMentionText } from '@/features/qa/components/QaMentionText';
import type { QaTcMentionView } from '@/features/qa/lib/qa-tc-mention';

/** 보기 상태의 담당자 태그 표시 */
export function QaTcMentionTags({
  view,
  multiline,
}: {
  view: QaTcMentionView;
  multiline: boolean;
}) {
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
      <QaMentionText view={view} />
    </div>
  );
}
