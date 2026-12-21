import type { CanvasCommentPin } from '@/editors/canvas/comments/hooks/canvas-comments';
import { useLongPressDrag } from '@/editors/canvas/hooks/use-long-press-drag';
import type { PinPoint } from '@/editors/canvas/lib/comment-pins';
import { Avatar, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

/** E2E · 브라우저 테스트가 찾는 이름 */
export const COMMENT_PIN_TEST_ID = 'canvas-comment-pin';

export function commentPinLabel(author: string): string {
  return `${author}의 댓글`;
}

export interface CommentPinButtonProps {
  pin: CanvasCommentPin;
  /** 핀 자리(층 기준 px) */
  point: PinPoint;
  focused: boolean;
  onOpen: () => void;
  /** 길게 눌러 옮겨 놓은 자리(화면 좌표). 없으면 옮길 수 없다(미리보기) */
  onDrop?: (client: PinPoint) => void;
}

/** 댓글 핀(CM-1b · C05): 작성자 이니셜 아바타. 누르면 창, 길게 눌러 끌면 옮긴다(CM+1) */
export function CommentPinButton({
  pin,
  point,
  focused,
  onOpen,
  onDrop,
}: CommentPinButtonProps) {
  const drag = useLongPressDrag((client) => onDrop?.(client));
  const offset = drag.offset ?? { x: 0, y: 0 };
  return (
    <button
      type="button"
      data-testid={COMMENT_PIN_TEST_ID}
      data-thread-id={pin.threadId}
      aria-label={commentPinLabel(pin.author)}
      aria-pressed={focused}
      className={cx(
        'nodrag nopan pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full shadow-popover',
        drag.offset ? 'cursor-grabbing' : 'cursor-pointer',
        focused && 'outline-2 outline-offset-2 outline-accent',
        FOCUS_RING,
      )}
      style={{ left: point.x + offset.x, top: point.y + offset.y }}
      {...(onDrop ? drag.handlers : {})}
      onClick={() => {
        if (!drag.consumeDrag()) {
          onOpen();
        }
      }}
    >
      <Avatar name={pin.author} size={24} />
    </button>
  );
}
