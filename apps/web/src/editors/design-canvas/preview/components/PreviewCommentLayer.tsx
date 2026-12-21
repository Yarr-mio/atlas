import type { ScreenNodeView } from '@polaris/doc-model';
import { useMemo, useRef } from 'react';
import {
  type CanvasCommentsValue,
  CommentPanelSlot,
  CommentPinButton,
  CommentToolOverlay,
  type PinPoint,
  pinPoint,
  pinRatio,
  placedPins,
  topBoxAt,
  useCanvasComments,
} from '@/editors/canvas';
import { previewBoxes } from '@/editors/design-canvas/preview/lib/preview-boxes';

export interface PreviewCommentLayerProps {
  nodes: readonly ScreenNodeView[];
  frame: ScreenNodeView;
  scale: number;
  /** 위쪽 바 `댓글`을 켰다: 요소를 누르면 그 자리에 새 대화 */
  commenting: boolean;
  /** 새 자리를 골랐다(댓글 끄기) */
  onPicked: () => void;
}

interface LayerProps extends PreviewCommentLayerProps {
  comments: CanvasCommentsValue;
}

function Layer({
  nodes,
  frame,
  scale,
  commenting,
  onPicked,
  comments,
}: LayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const boxes = useMemo(
    () => previewBoxes(nodes, frame.id, scale),
    [nodes, frame.id, scale],
  );
  const boxOf = (itemKey: string) =>
    boxes.find(({ id }) => id === itemKey) ?? null;
  const { focus } = comments;
  const focusBox = focus ? boxOf(focus.itemKey) : null;
  const focusPoint = focus && focusBox ? pinPoint(focusBox, focus) : null;

  const pick = (client: PinPoint) => {
    const rect = layerRef.current?.getBoundingClientRect();
    const point = rect
      ? { x: client.x - rect.left, y: client.y - rect.top }
      : null;
    const box = point ? topBoxAt(boxes, point) : null;
    if (point && box) {
      comments.open({
        itemKey: box.id,
        ...pinRatio(box, point),
        threadId: null,
      });
      onPicked();
    }
  };

  return (
    <div ref={layerRef} className="pointer-events-none absolute inset-0">
      {commenting && <CommentToolOverlay nodeAt={() => null} onPick={pick} />}
      {placedPins(comments.pins, boxOf).map(({ pin, point }) => (
        <CommentPinButton
          key={pin.threadId}
          pin={pin}
          point={point}
          focused={focus?.threadId === pin.threadId}
          onOpen={() => comments.open({ ...pin, threadId: pin.threadId })}
        />
      ))}
      {focusPoint && (
        <CommentPanelSlot
          point={focusPoint}
          width={frame.width * scale}
          panel={comments.panel}
        />
      )}
    </div>
  );
}

/**
 * 미리보기 댓글(PV-4): 지금 화면 요소의 댓글 핀(번호 핀과 함께), `댓글`을 켜면 요소를 눌러 새 대화.
 * 핀을 누르면 창이 열린다. 미리보기에서는 핀을 옮기지 않는다
 */
export function PreviewCommentLayer(props: PreviewCommentLayerProps) {
  const comments = useCanvasComments();
  return comments ? <Layer {...props} comments={comments} /> : null;
}
