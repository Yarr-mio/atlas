import { type IssueCommentEntry, issueKey } from '@polaris/schema';
import { useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import {
  CommentBody,
  CommentComposer,
  DeleteCommentDialog,
  editableBody,
  MessageMenu,
} from '@/features/comments';
import { TimelineItem } from '@/features/issues/detail/timeline/components/TimelineItem';
import { useCommentPeople } from '@/features/issues/detail/timeline/hooks/use-comment-people';
import { useIssueComments } from '@/features/issues/detail/timeline/hooks/use-issue-comments';
import type { EntryViewProps } from '@/features/issues/detail/timeline/lib/entry-view';
import { issueLink, type IssueTarget } from '@/features/issues/lib/links';

const KIND_LABEL = '댓글';
const EDITED = '수정됨';
const SAVE = '저장';
const DELETE_TITLE = '이 댓글을 삭제할까요?';

/** 댓글 링크 복사: 이슈 주소 + `?entry=<대화 id>` */
function useCopyEntryLink(issue: IssueTarget) {
  const router = useRouter();
  return (entryId: string) => {
    const key = issueKey(issue.projectKey, issue.number);
    const { href } = router.buildLocation(issueLink(issue, key, entryId));
    void navigator.clipboard.writeText(
      new URL(href, window.location.origin).href,
    );
  };
}

/** 댓글 한 줄: `댓글` 배지 · 쓴 사람 · 시각("수정됨") · 글(멘션 강조), `⋯`에 링크 복사 · (내 댓글) 수정 · 삭제 */
export function CommentEntry({
  entry,
  issue,
  focused,
}: EntryViewProps<IssueCommentEntry>) {
  const { members, meId } = useCommentPeople(issue.ws);
  const { edit, remove } = useIssueComments(issue);
  const copyLink = useCopyEntryLink(issue);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  return (
    <TimelineItem
      kindLabel={KIND_LABEL}
      tone="neutral"
      actor={entry.author.name}
      meta={entry.editedAt === null ? undefined : EDITED}
      createdAt={entry.createdAt}
      focused={focused}
      actions={
        <MessageMenu
          mine={entry.author.userId === meId}
          onCopyLink={() => copyLink(entry.id)}
          onEdit={() => setEditing(true)}
          onDelete={() => setDeleting(true)}
        />
      }
    >
      {editing ? (
        <CommentComposer
          members={members}
          busy={edit.isPending}
          initial={editableBody(entry.body)}
          submitLabel={SAVE}
          onCancel={() => setEditing(false)}
          onSubmit={(body) =>
            edit.mutateAsync({ entryId: entry.id, body }).then(
              () => {
                setEditing(false);
                return true;
              },
              () => false,
            )
          }
        />
      ) : (
        <CommentBody body={entry.body} />
      )}
      <DeleteCommentDialog
        open={deleting}
        root
        title={DELETE_TITLE}
        busy={remove.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          void remove.mutateAsync(entry.id).then(() => setDeleting(false));
        }}
      />
    </TimelineItem>
  );
}
