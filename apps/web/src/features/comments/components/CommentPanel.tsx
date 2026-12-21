import {
  CommentTargetType,
  type CommentThread,
  openThreadCount,
} from '@polaris/schema';
import type { CommentDocRef } from '@/features/comments/api/comment-api';
import { CommentComposer } from '@/features/comments/components/CommentComposer';
import { CommentThreadView } from '@/features/comments/components/CommentThreadView';
import { PanelHeader } from '@/features/comments/components/PanelHeader';
import { ResolvedThreads } from '@/features/comments/components/ResolvedThreads';
import {
  type NewThread,
  useCommentPanel,
} from '@/features/comments/hooks/use-comment-panel';
import { useCopyCommentLink } from '@/features/comments/hooks/use-copy-comment-link';

export const PANEL_LABEL = '블록 댓글';
/** 캔버스 핀의 창(CM-1b) */
export const PIN_PANEL_LABEL = '댓글';
const ESCAPE = 'Escape';

export function panelTitle(label: string, open: number): string {
  return `${label} · ${open}`;
}

/** 링크 복사 · 실패 안내 */
function PanelNotices({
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

interface PanelThreadProps {
  thread: CommentThread;
  panel: ReturnType<typeof useCommentPanel>;
  copy: ReturnType<typeof useCopyCommentLink>;
}

function PanelThread({ thread, panel, copy }: PanelThreadProps) {
  const { actions } = panel;
  return (
    <CommentThreadView
      thread={thread}
      meId={panel.meId}
      members={panel.candidates}
      busy={actions.busy}
      expanded={panel.expanded.has(thread.id)}
      onToggle={() => panel.toggle(thread.id)}
      onCopyLink={() => copy.copy(thread.id)}
      onEdit={(message, body) => actions.edit(thread.id, message.id, body)}
      onDelete={(message) => actions.remove(thread.id, message.id)}
    />
  );
}

/** 창 아래 입력(CM-3). 캔버스 핀은 Enter로 보낸다(CM-1b) */
function PanelComposer({
  panel,
  enterSends,
}: {
  panel: ReturnType<typeof useCommentPanel>;
  enterSends: boolean;
}) {
  return (
    <div className="border-t border-border-subtle p-3">
      <CommentComposer
        members={panel.candidates}
        busy={panel.actions.busy}
        enterSends={enterSends}
        onSubmit={panel.send}
      />
    </div>
  );
}

export interface CommentPanelProps {
  docRef: CommentDocRef;
  /** 이 블록의 대화(해결 포함) */
  threads: readonly CommentThread[];
  /** 미해결 대화가 없을 때 새 대화를 다는 곳 · 대상 이름(FR 행 · 절 · 요소, 창 제목에도 보인다) */
  newThread: NewThread;
  hasNext: boolean;
  onNext: () => void;
  onClose: () => void;
  /** 새 대화를 만들었다: 창이 그 대화를 열어 둔다(캔버스 새 핀) */
  onCreated: (thread: CommentThread) => void;
  /** 링크로 연 대화(CM-6): 해결된 것이면 `해결된 댓글`을 펼친 채 보인다 */
  linkedId?: string | null;
}

/** 댓글 창(C16 · CM-4): 머리 · 미해결 대화 · `해결된 댓글 n개 보기` · 입력. Esc로 닫는다 */
export function CommentPanel({
  docRef,
  threads,
  newThread,
  hasNext,
  onNext,
  onClose,
  onCreated,
  linkedId = null,
}: CommentPanelProps) {
  const panel = useCommentPanel(docRef, threads, newThread, onCreated);
  const copy = useCopyCommentLink(docRef);
  const { actions, linkTarget } = panel;
  const pin = newThread.target.type === CommentTargetType.Pin;
  const label = pin ? PIN_PANEL_LABEL : PANEL_LABEL;
  const onResolve = () => void actions.resolve(panel.open.map(({ id }) => id));
  const view = (thread: CommentThread) => (
    <PanelThread key={thread.id} thread={thread} panel={panel} copy={copy} />
  );
  return (
    <section
      role="dialog"
      aria-label={label}
      onKeyDown={(event) => event.key === ESCAPE && onClose()}
      className="flex w-90 flex-col rounded-card border border-border-subtle bg-surface text-left shadow-popover"
    >
      <PanelHeader
        target={newThread.label}
        title={panelTitle(label, openThreadCount(threads))}
        canResolve={panel.open.length > 0 && !actions.busy}
        onResolve={onResolve}
        hasNext={hasNext}
        onNext={onNext}
        onCopyLink={linkTarget ? () => copy.copy(linkTarget.id) : null}
        onClose={onClose}
      />
      <div className="flex max-h-96 flex-col gap-4 overflow-auto px-4 py-3 empty:hidden">
        {panel.open.map(view)}
        <ResolvedThreads
          threads={panel.resolved}
          linkedId={linkedId}
          busy={actions.busy}
          renderThread={view}
          onReopen={(id) => void actions.reopen(id)}
        />
        <PanelNotices copied={copy.copied} error={actions.message} />
      </div>
      <PanelComposer panel={panel} enterSends={pin} />
    </section>
  );
}
