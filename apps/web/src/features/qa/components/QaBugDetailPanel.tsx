import type { QaBugDetail } from '@polaris/schema';
import { QaBugDetailProps } from '@/features/qa/components/QaBugDetailProps';
import { QaBugAssignerPanel } from '@/features/qa/components/QaBugAssignerPanel';
import { QaBugHoldAction } from '@/features/qa/components/QaBugHoldAction';
import { QaBugReassignMenu } from '@/features/qa/components/QaBugReassignMenu';
import { QaBugWorkPanel } from '@/features/qa/components/QaBugWorkPanel';
import { QaBugCommentBox } from '@/features/qa/components/QaBugCommentBox';
import { QaBugSupplementPanel } from '@/features/qa/components/QaBugSupplementPanel';

export interface QaBugDetailPanelProps {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  userId: string;
  pending: boolean;
  onComment: (body: string) => Promise<boolean>;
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
  onComment,
  onAssign,
  onNeedsRepro,
  onStartFix,
  onFix,
  onReverify,
}: QaBugDetailPanelProps) {
  const assigner = { item, ws, projectKey, projectId, userId, pending };
  const scope = { ws, projectKey, projectId, bugId: item.id };
  return (
    <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-border-subtle bg-surface">
      <header className="flex min-h-15 items-center justify-between gap-2 border-b border-border-subtle px-5 py-3">
        <h2 className="text-body font-semibold text-text">속성</h2>
        <div className="flex items-center gap-2">
          {item.assignee && (
            <QaBugHoldAction {...assigner} button={{ size: 'sm' }} />
          )}
          <QaBugReassignMenu {...assigner} />
        </div>
      </header>
      <QaBugDetailProps
        item={item}
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        onAssign={onAssign}
      />
      <QaBugSupplementPanel item={item} scope={scope} userId={userId} />
      <QaBugWorkPanel
        item={item}
        scope={scope}
        userId={userId}
        pending={pending}
        onNeedsRepro={onNeedsRepro}
        onStartFix={onStartFix}
        onFix={onFix}
        onReverify={onReverify}
      />
      <QaBugAssignerPanel {...assigner} />
      <QaBugCommentBox ws={ws} busy={pending} onSubmit={onComment} />
    </aside>
  );
}
