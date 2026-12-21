import type { CommentThread } from '@polaris/schema';
import { CircleCheck } from 'lucide-react';
import { CommentThreadView } from '@/features/comments/components/CommentThreadView';
import type { TextCommentPanel } from '@/features/comments/hooks/use-text-comment-panel';
import { Button, cx } from '@/ui';

export interface TextThreadBodyProps {
  thread: CommentThread;
  panel: TextCommentPanel;
  onCopyLink: (threadId: string) => void;
}

/** 대화 하나의 댓글 · 답글(CM-4): 수정 · 삭제 · 링크 복사 */
export function TextThreadBody({
  thread,
  panel,
  onCopyLink,
}: TextThreadBodyProps) {
  const { actions } = panel;
  return (
    <CommentThreadView
      thread={thread}
      meId={panel.meId}
      members={panel.candidates}
      busy={actions.busy}
      expanded={panel.expanded.has(thread.id)}
      onToggle={() => panel.toggle(thread.id)}
      onCopyLink={() => onCopyLink(thread.id)}
      onEdit={(message, body) => actions.edit(thread.id, message.id, body)}
      onDelete={(message) => actions.remove(thread.id, message.id)}
    />
  );
}

export interface TextThreadCardProps extends TextThreadBodyProps {
  /** 대상 이름이 없을 때 위 줄에 보일 문서 이름 */
  title: string;
  focused: boolean;
  onReply: () => void;
}

/** 미해결 대화 카드(I01): 위 파란 줄 = 댓글 단 본문 위치(대상 이름), 대화, `답글` · `해결` */
export function TextThreadCard({
  title,
  focused,
  onReply,
  ...body
}: TextThreadCardProps) {
  const { thread, panel } = body;
  const label = thread.targetLabel ?? title;
  return (
    <article
      aria-label={`댓글: ${label}`}
      aria-current={focused || undefined}
      className={cx(
        'flex flex-col gap-3 rounded-card border border-border-subtle bg-surface p-3',
        focused && 'border-border-accent ring-1 ring-border-accent',
      )}
    >
      <p className="border-l-2 border-border-accent pl-2 text-caption text-text-tertiary">
        {label}
      </p>
      <TextThreadBody {...body} />
      <div className="flex gap-1">
        <Button size="sm" variant="ghost" onClick={onReply}>
          답글
        </Button>
        <Button
          size="sm"
          variant="ghost"
          leadingIcon={<CircleCheck aria-hidden />}
          disabled={panel.actions.busy}
          onClick={() => void panel.actions.resolve([thread.id])}
        >
          해결
        </Button>
      </div>
    </article>
  );
}
