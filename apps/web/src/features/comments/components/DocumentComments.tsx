import type { CommentThread } from '@polaris/schema';
import type { ReactNode } from 'react';
import type * as Y from 'yjs';
import { BlockCommentsProvider } from '@/editors/blocks/comments';
import { CanvasCommentsProvider } from '@/editors/canvas/comments';
import { CommentPanel } from '@/features/comments/components/CommentPanel';
import { useBlockPositionSync } from '@/features/comments/hooks/use-block-position-sync';
import { useCommentContexts } from '@/features/comments/hooks/use-comment-contexts';
import { useCommentDocRef } from '@/features/comments/hooks/use-comment-doc-ref';
import { useCommentFocus } from '@/features/comments/hooks/use-comment-focus';
import { useDocumentComments } from '@/features/comments/hooks/use-document-comments';
import { useVisibleComments } from '@/features/comments/hooks/use-visible-comments';
import {
  focusOf,
  newThreadTarget,
  nextOpenThread,
  threadsAt,
} from '@/features/comments/lib/panel-threads';
import { panelTargetLabel } from '@/features/comments/lib/target-label';
import { Toast } from '@/ui';

const MISSING_TEXT = '링크의 댓글을 찾을 수 없습니다';
const NO_THREADS: readonly CommentThread[] = [];

export interface DocumentCommentsProps {
  documentId: string;
  /** 문서 내용: 지운 블록의 대화를 숨기고(CM-7) 대상 이름을 읽는다 */
  doc: Y.Doc;
  children: ReactNode;
}

/**
 * 문서 댓글(CM-1 ~ 6 · CM-1b): 대화를 읽어 글 문서 여백 · 표 행 · 캔버스 핀과 댓글 창에 준다.
 * 링크로 연 대화가 없으면 안내
 */
export function DocumentComments({
  documentId,
  doc,
  children,
}: DocumentCommentsProps) {
  const docRef = useCommentDocRef(documentId);
  const threads = useDocumentComments(docRef);
  const focus = useCommentFocus(threads);
  const loaded = threads ?? NO_THREADS;
  useBlockPositionSync(doc, docRef, loaded);
  const visible = useVisibleComments(doc, loaded, focus.target);
  const { target, threads: all } = visible;
  const shown = target ? threadsAt(all, target) : [];
  const next = target ? nextOpenThread(all, shown) : null;
  const newTarget = target ? newThreadTarget(target) : null;
  const panel = newTarget && (
    <CommentPanel
      key={JSON.stringify(newTarget)}
      docRef={docRef}
      threads={shown}
      newThread={{
        target: newTarget,
        label: panelTargetLabel(doc, newTarget, shown),
      }}
      hasNext={next !== null}
      onNext={() => next && focus.setTarget(focusOf(next))}
      onClose={focus.close}
      onCreated={(thread) => focus.setTarget(focusOf(thread))}
      linkedId={focus.linked}
    />
  );
  const contexts = useCommentContexts({
    docRef,
    doc,
    threads: all,
    focus: { ...focus, target },
    panel,
  });

  return (
    <BlockCommentsProvider value={contexts.block}>
      <CanvasCommentsProvider value={contexts.canvas}>
        {children}
        {focus.missing && (
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-comment-panel flex justify-center">
            <Toast className="pointer-events-auto" onDismiss={focus.dismiss}>
              {MISSING_TEXT}
            </Toast>
          </div>
        )}
      </CanvasCommentsProvider>
    </BlockCommentsProvider>
  );
}
