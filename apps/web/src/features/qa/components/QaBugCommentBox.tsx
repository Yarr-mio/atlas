import { CommentComposer } from '@/features/comments';
import { useQaBugMentionMembers } from '@/features/qa/hooks/use-qa-bug-people';

const LABEL = '기록 남기기';

/** 활동 기록 입력, 멘션은 댓글 입력과 같은 방식 */
export function QaBugCommentBox({
  ws,
  busy,
  onSubmit,
}: {
  ws: string;
  busy: boolean;
  onSubmit: (body: string) => Promise<boolean>;
}) {
  const members = useQaBugMentionMembers(ws);
  return (
    <section className="mt-auto flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <h2 className="text-body-sm font-medium text-text">{LABEL}</h2>
      <CommentComposer
        members={members}
        busy={busy}
        label={LABEL}
        placeholder="기록 또는 @멘션"
        submitLabel="등록"
        listAbove
        onSubmit={onSubmit}
      />
    </section>
  );
}
