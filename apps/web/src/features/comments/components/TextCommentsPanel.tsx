import { X } from 'lucide-react';
import { CommentComposer } from '@/features/comments/components/CommentComposer';
import { ResolvedThreads } from '@/features/comments/components/ResolvedThreads';
import {
  TextThreadBody,
  TextThreadCard,
} from '@/features/comments/components/TextThreadCard';
import { useCopyCommentLink } from '@/features/comments/hooks/use-copy-comment-link';
import {
  type TextCommentPanel,
  type TextCommentPanelInput,
  useTextCommentPanel,
} from '@/features/comments/hooks/use-text-comment-panel';
import { IconButton } from '@/ui';

const EMPTY_TEXT = '본문에서 글을 골라 댓글을 달 수 있습니다.';
const NEW_TEXT = '고른 글에 댓글';

export interface TextCommentsPanelProps extends TextCommentPanelInput {
  /** 링크로 연 대화(CM-6). 해결된 것이면 `해결된 댓글`을 펼친다 */
  linkedId: string | null;
}

/** 입력 위 한 줄: 무엇에 쓰는지(답글 · 고른 글의 새 댓글 · 안내) */
function ComposerContext({
  panel,
  title,
  onCancel,
}: {
  panel: TextCommentPanel;
  title: string;
  onCancel: () => void;
}) {
  const { replyTo } = panel;
  if (!replyTo) {
    return (
      <p className="text-caption text-text-tertiary">
        {panel.canSend ? NEW_TEXT : EMPTY_TEXT}
      </p>
    );
  }
  return (
    <div className="flex items-center gap-1 text-caption text-text-tertiary">
      <span className="min-w-0 flex-1 truncate">
        답글: {replyTo.targetLabel ?? title}
      </span>
      <IconButton
        label="답글 그만두기"
        icon={<X aria-hidden />}
        variant="ghost"
        size="sm"
        onClick={onCancel}
      />
    </div>
  );
}

/** 링크 복사 · 실패 안내 */
function Notices({
  copied,
  error,
}: {
  copied: boolean;
  error: string | undefined;
}) {
  return (
    <>
      {copied && (
        <p role="status" className="text-caption text-text-tertiary">
          링크를 복사했습니다
        </p>
      )}
      {error && (
        <p role="alert" className="text-caption text-text-danger">
          {error}
        </p>
      )}
    </>
  );
}

/**
 * 개발 문서 오른쪽 패널 `댓글` 탭(I01): 미해결 대화 카드(본문 순서) · `해결된 댓글 n개 보기` ·
 * 아래 입력(고른 대화의 답글이거나 고른 글의 새 대화, `@` 멘션)
 */
export function TextCommentsPanel({
  linkedId,
  ...input
}: TextCommentsPanelProps) {
  const panel = useTextCommentPanel(input);
  const copy = useCopyCommentLink(input.docRef);
  const { actions } = panel;
  return (
    <section aria-label="댓글" className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4">
        {panel.open.map((thread) => (
          <TextThreadCard
            key={thread.id}
            thread={thread}
            panel={panel}
            title={input.title}
            focused={thread.id === input.focusId}
            onReply={() => input.onChoose(thread.id)}
            onCopyLink={copy.copy}
          />
        ))}
        <ResolvedThreads
          threads={panel.resolved}
          linkedId={linkedId}
          busy={actions.busy}
          renderThread={(thread) => (
            <TextThreadBody
              key={thread.id}
              thread={thread}
              panel={panel}
              onCopyLink={copy.copy}
            />
          )}
          onReopen={(id) => void actions.reopen(id)}
        />
        <Notices copied={copy.copied} error={actions.message} />
      </div>
      <div className="flex flex-col gap-2 border-t border-border-subtle p-3">
        <ComposerContext
          panel={panel}
          title={input.title}
          onCancel={() => input.onChoose(null)}
        />
        <CommentComposer
          members={panel.candidates}
          busy={actions.busy || !panel.canSend}
          onSubmit={panel.send}
        />
      </div>
    </section>
  );
}
