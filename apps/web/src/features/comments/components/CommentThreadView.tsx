import type { CommentMessage, CommentThread } from '@polaris/schema';
import { CommentMessageItem } from '@/features/comments/components/CommentMessageItem';
import type { MentionMember } from '@/features/comments/lib/mention-text';

export interface CommentThreadViewProps {
  thread: CommentThread;
  meId: string | undefined;
  members: readonly MentionMember[];
  busy: boolean;
  /** 답글을 펼쳤는지("답글 N개") */
  expanded: boolean;
  onToggle: () => void;
  onCopyLink: () => void;
  onEdit: (message: CommentMessage, body: string) => Promise<boolean>;
  onDelete: (message: CommentMessage) => Promise<boolean>;
}

export function repliesLabel(count: number): string {
  return `답글 ${count}개`;
}

/** 대화 하나(CM-4): 원댓글 + "답글 N개"로 묶은 답글 */
export function CommentThreadView({
  thread,
  meId,
  members,
  busy,
  expanded,
  onToggle,
  onCopyLink,
  onEdit,
  onDelete,
}: CommentThreadViewProps) {
  const [root, ...replies] = thread.messages;
  const item = (message: CommentMessage, isRoot: boolean) => (
    <CommentMessageItem
      key={message.id}
      message={message}
      root={isRoot}
      mine={message.author.id === meId}
      members={members}
      busy={busy}
      onCopyLink={onCopyLink}
      onEdit={(body) => onEdit(message, body)}
      onDelete={() => onDelete(message)}
    />
  );
  return (
    <div className="flex flex-col gap-2">
      {root && item(root, true)}
      {replies.length > 0 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="self-start pl-8 text-caption font-medium text-text-accent hover:underline"
        >
          {repliesLabel(replies.length)}
        </button>
      )}
      {expanded && (
        <div className="flex flex-col gap-2 pl-8">
          {replies.map((reply) => item(reply, false))}
        </div>
      )}
    </div>
  );
}
