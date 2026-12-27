import type { QaBugDetail } from '@polaris/schema';
import { QaBugDetailProps } from '@/features/qa/components/QaBugDetailProps';
import { QaBugDraftPanel } from '@/features/qa/components/QaBugDraftPanel';
import { QaBugAssignerPanel } from '@/features/qa/components/QaBugAssignerPanel';
import { QaBugHoldAction } from '@/features/qa/components/QaBugHoldAction';
import { QaBugReassignMenu } from '@/features/qa/components/QaBugReassignMenu';
import { QaBugWorkPanel } from '@/features/qa/components/QaBugWorkPanel';
import { QaBugCommentBox } from '@/features/qa/components/QaBugCommentBox';
import { QaBugReadOnlyNotice } from '@/features/qa/components/QaBugReadOnlyNotice';
import { QaBugSupplementPanel } from '@/features/qa/components/QaBugSupplementPanel';
import { bugReadOnly } from '@/features/qa/lib/bug-work';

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

/** 상세 오른쪽, 보기만 가능한 리포트는 속성과 안내만 표시 */
export function QaBugDetailPanel(props: QaBugDetailPanelProps) {
  const { item, ws, projectKey, projectId, userId, pending, onAssign } = props;
  const readOnly = bugReadOnly(item);
  const assigner = { item, ws, projectKey, projectId, userId, pending };
  return (
    <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-l border-border-subtle bg-surface">
      <header className="flex min-h-15 items-center justify-between gap-2 border-b border-border-subtle px-5 py-3">
        <h2 className="text-body font-semibold text-text">속성</h2>
        {!readOnly && (
          <div className="flex items-center gap-2">
            {item.assignee && (
              <QaBugHoldAction {...assigner} button={{ size: 'sm' }} />
            )}
            <QaBugReassignMenu
              item={item}
              ws={ws}
              projectKey={projectKey}
              projectId={projectId}
              pending={pending}
            />
          </div>
        )}
      </header>
      <QaBugDetailProps
        item={item}
        ws={ws}
        projectKey={projectKey}
        projectId={projectId}
        onAssign={onAssign}
      />
      {readOnly ? (
        <QaBugReadOnlyNotice ws={ws} projectKey={projectKey} />
      ) : (
        <PanelActions {...props} />
      )}
    </aside>
  );
}

/** 초안 이어서 작성, 보완, 내 작업, 보류, 기록 남기기 */
function PanelActions({
  item,
  ws,
  projectKey,
  projectId,
  userId,
  pending,
  onComment,
  onNeedsRepro,
  onStartFix,
  onFix,
  onReverify,
}: QaBugDetailPanelProps) {
  const assigner = { item, ws, projectKey, projectId, userId, pending };
  const scope = { ws, projectKey, projectId, bugId: item.id };
  return (
    <>
      <QaBugDraftPanel item={item} scope={scope} userId={userId} />
      <QaBugSupplementPanel item={item} scope={scope} userId={userId} />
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
      <QaBugCommentBox ws={ws} busy={pending} onSubmit={onComment} />
    </>
  );
}
