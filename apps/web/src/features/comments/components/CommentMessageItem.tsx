import type { CommentMessage } from '@polaris/schema';
import { useState } from 'react';
import { CommentBody } from '@/features/comments/components/CommentBody';
import { CommentComposer } from '@/features/comments/components/CommentComposer';
import { DeleteCommentDialog } from '@/features/comments/components/DeleteCommentDialog';
import { MessageMenu } from '@/features/comments/components/MessageMenu';
import {
  editableBody,
  type MentionMember,
} from '@/features/comments/lib/mention-text';
import { relativeTimeLabel } from '@/shared/time';
import { Avatar } from '@/ui';

const EDITED = '수정됨';

interface MessageHeadProps {
  message: CommentMessage;
  mine: boolean;
  onCopyLink: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** 작성자 · 시각 · "수정됨" · `⋯` */
function MessageHead({
  message,
  mine,
  onCopyLink,
  onEdit,
  onDelete,
}: MessageHeadProps) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-body-sm font-medium text-text">
        {message.author.name}
      </span>
      <span className="text-caption text-text-tertiary">
        {relativeTimeLabel(message.createdAt, new Date())}
      </span>
      {message.editedAt && (
        <span className="text-caption text-text-tertiary">{EDITED}</span>
      )}
      <span className="ml-auto">
        <MessageMenu
          mine={mine}
          onCopyLink={onCopyLink}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </span>
    </div>
  );
}

export interface CommentMessageItemProps {
  message: CommentMessage;
  /** 대화의 첫 댓글이면 지울 때 답글까지 */
  root: boolean;
  mine: boolean;
  members: readonly MentionMember[];
  busy: boolean;
  onCopyLink: () => void;
  onEdit: (body: string) => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}

/** 댓글 하나(CM-4): 작성자 · 시각 · "수정됨" · 글, `⋯`에 댓글 링크 복사 · (내 댓글) 수정 · 삭제 */
export function CommentMessageItem({
  message,
  root,
  mine,
  members,
  busy,
  onCopyLink,
  onEdit,
  onDelete,
}: CommentMessageItemProps) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  return (
    <article
      aria-label={`${message.author.name}의 댓글`}
      className="flex gap-2"
    >
      <Avatar name={message.author.name} size={24} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <MessageHead
          message={message}
          mine={mine}
          onCopyLink={onCopyLink}
          onEdit={() => setEditing(true)}
          onDelete={() => setDeleting(true)}
        />
        {editing ? (
          <CommentComposer
            members={members}
            busy={busy}
            initial={editableBody(message.body)}
            submitLabel="저장"
            onCancel={() => setEditing(false)}
            onSubmit={(body) =>
              onEdit(body).then((done) => {
                setEditing(!done);
                return done;
              })
            }
          />
        ) : (
          <CommentBody body={message.body} />
        )}
      </div>
      <DeleteCommentDialog
        open={deleting}
        root={root}
        busy={busy}
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          void onDelete().then((done) => done && setDeleting(false));
        }}
      />
    </article>
  );
}
