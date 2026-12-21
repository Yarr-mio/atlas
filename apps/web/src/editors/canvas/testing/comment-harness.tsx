import { type ReactNode, useEffect, useState } from 'react';
import {
  type CanvasCommentPin,
  type CanvasCommentSpot,
  CanvasCommentsProvider,
} from '@/editors/canvas/comments/hooks/canvas-comments';

export const HARNESS_PANEL = '테스트 댓글 창';
export const HARNESS_AUTHOR = '하늘';

/** 댓글 기능 대신 캔버스에 문맥을 주고, 연 자리 · 옮긴 핀을 남긴다 */
export const commentHarness = {
  opened: [] as CanvasCommentSpot[],
  moved: [] as { threadId: string; spot: CanvasCommentSpot }[],
  setPins: (_pins: CanvasCommentPin[]) => {},
};

export function resetCommentHarness(): void {
  commentHarness.opened = [];
  commentHarness.moved = [];
}

/** 연 자리에 대화를 하나 단 핀 */
export function pinAt(spot: CanvasCommentSpot): CanvasCommentPin {
  return {
    threadId: crypto.randomUUID(),
    itemKey: spot.itemKey,
    x: spot.x,
    y: spot.y,
    author: HARNESS_AUTHOR,
  };
}

export function CommentHarness({ children }: { children: ReactNode }) {
  const [pins, setPins] = useState<CanvasCommentPin[]>([]);
  const [focus, setFocus] = useState<CanvasCommentSpot | null>(null);
  useEffect(() => {
    commentHarness.setPins = setPins;
  }, []);
  return (
    <CanvasCommentsProvider
      value={{
        pins,
        focus,
        open: (spot) => {
          commentHarness.opened.push(spot);
          setFocus(spot);
        },
        move: (threadId, spot) => commentHarness.moved.push({ threadId, spot }),
        close: () => setFocus(null),
        panel: (
          <section role="dialog" aria-label={HARNESS_PANEL}>
            {HARNESS_PANEL}
          </section>
        ),
      }}
    >
      {children}
    </CanvasCommentsProvider>
  );
}
