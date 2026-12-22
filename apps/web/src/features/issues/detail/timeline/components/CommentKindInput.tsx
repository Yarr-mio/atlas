import { CommentComposer } from '@/features/comments';
import type { ComposerInputProps } from '@/features/issues/detail/timeline/lib/composer-kind';
import { useCommentPeople } from '@/features/issues/detail/timeline/hooks/use-comment-people';
import { useIssueComments } from '@/features/issues/detail/timeline/hooks/use-issue-comments';

const SEND = '남기기';

/** 입력칸 `댓글` 종류: 글 + `@` 멘션(팀원). 보내면 타임라인 끝에 댓글이 붙는다 */
export function CommentKindInput({ issue, kindPicker }: ComposerInputProps) {
  const { members } = useCommentPeople(issue.ws);
  const { add } = useIssueComments(issue);
  return (
    <CommentComposer
      members={members}
      busy={add.isPending}
      submitLabel={SEND}
      extraActions={kindPicker}
      onSubmit={(body) =>
        add.mutateAsync(body).then(
          () => true,
          () => false,
        )
      }
    />
  );
}
