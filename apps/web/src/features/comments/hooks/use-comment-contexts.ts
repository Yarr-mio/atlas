import { CommentTargetType } from '@polaris/schema';
import type { ReactNode } from 'react';
import type * as Y from 'yjs';
import type { BlockCommentsValue } from '@/editors/blocks/comments';
import type { CanvasCommentsValue } from '@/editors/canvas/comments';
import type { CommentDocRef } from '@/features/comments/api/comment-api';
import { useCommentActions } from '@/features/comments/hooks/use-comment-actions';
import type { CommentFocus } from '@/features/comments/hooks/use-comment-focus';
import {
  blockMarks,
  pinMarks,
  rowMarks,
} from '@/features/comments/lib/panel-threads';
import { commentTargetLabel } from '@/features/comments/lib/target-label';
import type { CommentThread } from '@polaris/schema';

export interface CommentContexts {
  block: BlockCommentsValue;
  canvas: CanvasCommentsValue;
}

/** 대화 · 열린 곳 · 창을 편집기 문맥 둘(글 문서 블록 · 캔버스 핀)로 나눠 준다 */
export interface CommentContextsInput {
  docRef: CommentDocRef;
  /** 핀을 옮길 때 새 요소 이름을 읽는다 */
  doc: Y.Doc;
  threads: readonly CommentThread[];
  focus: CommentFocus;
  panel: ReactNode;
}

export function useCommentContexts({
  docRef,
  doc,
  threads,
  focus,
  panel,
}: CommentContextsInput): CommentContexts {
  const actions = useCommentActions(docRef);
  const { target } = focus;
  return {
    block: {
      marks: blockMarks(threads),
      focus: target?.type === CommentTargetType.Block ? target.spot : null,
      open: (spot) => focus.setTarget({ type: CommentTargetType.Block, spot }),
      rowMarks: rowMarks(threads),
      focusRow: target?.type === CommentTargetType.Row ? target.itemKey : null,
      openRow: (itemKey) =>
        focus.setTarget({ type: CommentTargetType.Row, itemKey }),
      close: focus.close,
      panel,
    },
    canvas: {
      pins: pinMarks(threads),
      focus: target?.type === CommentTargetType.Pin ? target.spot : null,
      open: (spot) => focus.setTarget({ type: CommentTargetType.Pin, spot }),
      move: (threadId, { itemKey, x, y }) => {
        if (target?.type === CommentTargetType.Pin) {
          focus.close();
        }
        const pin = { type: CommentTargetType.Pin, itemKey, x, y };
        void actions.movePin(threadId, pin, commentTargetLabel(doc, pin));
      },
      close: focus.close,
      panel,
    },
  };
}
