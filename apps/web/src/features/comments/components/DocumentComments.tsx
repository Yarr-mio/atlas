import { CommentTargetType } from '@polaris/schema';
import type { ReactNode } from 'react';
import {
  BlockCommentsProvider,
  type BlockCommentsValue,
} from '@/editors/blocks';
import { CommentPanel } from '@/features/comments/components/CommentPanel';
import { useCommentDocRef } from '@/features/comments/hooks/use-comment-doc-ref';
import { useCommentFocus } from '@/features/comments/hooks/use-comment-focus';
import { useDocumentComments } from '@/features/comments/hooks/use-document-comments';
import {
  blockMarks,
  focusOf,
  newThreadTarget,
  nextOpenThread,
  rowMarks,
  threadsAt,
} from '@/features/comments/lib/panel-threads';
import { Toast } from '@/ui';

const MISSING_TEXT = '링크의 댓글을 찾을 수 없습니다';

export interface DocumentCommentsProps {
  documentId: string;
  children: ReactNode;
}

/** 문서 댓글(CM-1 ~ 6): 대화를 읽어 편집기 여백 · 표 행 · 집중 모드 · 댓글 창에 준다. 링크로 연 대화가 없으면 안내 */
export function DocumentComments({
  documentId,
  children,
}: DocumentCommentsProps) {
  const docRef = useCommentDocRef(documentId);
  const threads = useDocumentComments(docRef);
  const focus = useCommentFocus(threads);
  const all = threads ?? [];
  const { target } = focus;
  const shown = target ? threadsAt(all, target) : [];
  const next = target ? nextOpenThread(all, shown) : null;

  const value: BlockCommentsValue = {
    marks: blockMarks(all),
    focus: target?.type === CommentTargetType.Block ? target.spot : null,
    open: (spot) => focus.setTarget({ type: CommentTargetType.Block, spot }),
    rowMarks: rowMarks(all),
    focusRow: target?.type === CommentTargetType.Row ? target.itemKey : null,
    openRow: (itemKey) =>
      focus.setTarget({ type: CommentTargetType.Row, itemKey }),
    close: focus.close,
    panel: target && (
      <CommentPanel
        key={JSON.stringify(newThreadTarget(target))}
        docRef={docRef}
        threads={shown}
        newTarget={newThreadTarget(target)}
        hasNext={next !== null}
        onNext={() => next && focus.setTarget(focusOf(next))}
        onClose={focus.close}
      />
    ),
  };

  return (
    <BlockCommentsProvider value={value}>
      {children}
      {focus.missing && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-comment-panel flex justify-center">
          <Toast className="pointer-events-auto" onDismiss={focus.dismiss}>
            {MISSING_TEXT}
          </Toast>
        </div>
      )}
    </BlockCommentsProvider>
  );
}
