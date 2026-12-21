import { useMemo } from 'react';
import { CommentPanelSlot } from '@/editors/canvas/components/CommentPanelSlot';
import { CommentPinButton } from '@/editors/canvas/components/CommentPinButton';
import { CommentToolOverlay } from '@/editors/canvas/components/CommentToolOverlay';
import {
  type CanvasCommentsValue,
  useCanvasComments,
} from '@/editors/canvas/comments/hooks/canvas-comments';
import { useCommentTool } from '@/editors/canvas/hooks/comment-tool';
import { useCanvasSize } from '@/editors/canvas/hooks/use-canvas-size';
import { useFlowPinBoxes } from '@/editors/canvas/hooks/use-flow-pin-boxes';
import { CAPTURE_SKIP_CLASS } from '@/editors/canvas/lib/capture-filter';
import {
  type PinPoint,
  pinPoint,
  placedPins,
} from '@/editors/canvas/lib/comment-pins';
import { flowNodeAt } from '@/editors/canvas/lib/node-at-point';
import { cx } from '@/ui';

function useLayerKeys(comments: CanvasCommentsValue): string[] {
  const { pins, focus } = comments;
  return useMemo(
    () => [
      ...new Set([
        ...pins.map(({ itemKey }) => itemKey),
        ...(focus ? [focus.itemKey] : []),
      ]),
    ],
    [pins, focus],
  );
}

function CommentLayer({ comments }: { comments: CanvasCommentsValue }) {
  const tool = useCommentTool();
  const { width } = useCanvasSize();
  const boxes = useFlowPinBoxes(useLayerKeys(comments));
  const { focus } = comments;
  const focusBox = focus ? boxes.screenBox(focus.itemKey) : null;
  const focusPoint = focus && focusBox ? pinPoint(focusBox, focus) : null;

  const spotAt = (nodeId: string | null, client: PinPoint) => {
    const ratio = nodeId ? boxes.ratioAt(nodeId, client) : null;
    return nodeId && ratio ? { itemKey: nodeId, ...ratio } : null;
  };

  return (
    <div
      className={cx(
        'pointer-events-none absolute inset-0 z-canvas-overlay overflow-hidden',
        CAPTURE_SKIP_CLASS,
      )}
    >
      {tool?.active && (
        <CommentToolOverlay
          nodeAt={flowNodeAt}
          onPick={(client, nodeId) => {
            const spot = spotAt(nodeId, client);
            if (spot) {
              comments.open({ ...spot, threadId: null });
              tool.setActive(false);
            }
          }}
        />
      )}
      {placedPins(comments.pins, boxes.screenBox).map(({ pin, point }) => (
        <CommentPinButton
          key={pin.threadId}
          pin={pin}
          point={point}
          focused={focus?.threadId === pin.threadId}
          onOpen={() => comments.open({ ...pin, threadId: pin.threadId })}
          onDrop={(client) => {
            const spot = spotAt(flowNodeAt(client), client);
            if (spot) {
              comments.move(pin.threadId, { ...spot, threadId: pin.threadId });
            }
          }}
        />
      ))}
      {focusPoint && (
        <CommentPanelSlot
          point={focusPoint}
          width={width}
          panel={comments.panel}
        />
      )}
    </div>
  );
}

/**
 * 캔버스 댓글 층(CM-1b · CM+1): 요소를 따라 움직이는 핀, 댓글 도구 덮개, 열린 자리 옆 창.
 * 댓글 기능 밖이면 그리지 않는다
 */
export function CanvasCommentLayer() {
  const comments = useCanvasComments();
  return comments ? <CommentLayer comments={comments} /> : null;
}
