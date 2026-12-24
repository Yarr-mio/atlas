import type { QaBugDetail } from '@polaris/schema';
import { QaBugDetailProps } from '@/features/qa/components/QaBugDetailProps';
import { QaBugAssignerPanel } from '@/features/qa/components/QaBugAssignerPanel';
import { QaBugReassignMenu } from '@/features/qa/components/QaBugReassignMenu';
import { QaBugWorkPanel } from '@/features/qa/components/QaBugWorkPanel';
import { Button, TextArea } from '@/ui';

export interface QaBugDetailPanelProps {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  userId: string;
  pending: boolean;
  comment: string;
  onComment: (value: string) => void;
  onCommentSubmit: () => void;
  onAssign: (userId: string) => void;
  onNeedsRepro: () => void;
  onStartFix: () => void;
  onFix: () => void;
  onReverify: (input: {
    result: 'pass' | 'fail';
    environment: NonNullable<QaBugDetail['environment']>;
    memo: string;
  }) => void;
}

export function QaBugDetailPanel({
  item,
  ws,
  projectKey,
  projectId,
  userId,
  pending,
  comment,
  onComment,
  onCommentSubmit,
  onAssign,
  onNeedsRepro,
  onStartFix,
  onFix,
  onReverify,
}: QaBugDetailPanelProps) {
  const assigner = { item, ws, projectKey, projectId, userId, pending };
  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border-subtle bg-surface">
      <header className="flex min-h-15 items-center justify-between gap-2 border-b border-border-subtle px-5 py-3">
        <h2 className="text-body font-semibold text-text">속성</h2>
        <QaBugReassignMenu {...assigner} />
      </header>
      <QaBugDetailProps
        item={item}
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        onAssign={onAssign}
      />
      <QaBugWorkPanel
        item={item}
        userId={userId}
        pending={pending}
        onNeedsRepro={onNeedsRepro}
        onStartFix={onStartFix}
        onFix={onFix}
        onReverify={onReverify}
      />
      <QaBugAssignerPanel {...assigner} />
      <CommentBox
        comment={comment}
        pending={pending}
        onComment={onComment}
        onSubmit={onCommentSubmit}
      />
    </aside>
  );
}

function CommentBox({
  comment,
  pending,
  onComment,
  onSubmit,
}: {
  comment: string;
  pending: boolean;
  onComment: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <section className="mt-auto flex flex-col gap-2 border-t border-border-subtle px-5 py-4">
      <TextArea
        label="기록 남기기"
        value={comment}
        onChange={(event) => onComment(event.currentTarget.value)}
      />
      <Button
        className="self-end"
        disabled={pending || comment.trim() === ''}
        onClick={onSubmit}
      >
        등록
      </Button>
    </section>
  );
}
