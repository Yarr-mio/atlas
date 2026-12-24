import type { RefObject } from 'react';
import type { Awareness } from 'y-protocols/awareness';
import { CAPTURE_SKIP_CLASS } from '@/editors/canvas/lib/capture-filter';
import { CursorChatLayer } from '@/editors/canvas/pointers/components/CursorChatLayer';
import { RemotePointers } from '@/editors/canvas/pointers/components/RemotePointers';
import { useOwnPointer } from '@/editors/canvas/pointers/hooks/use-own-pointer';
import { useSendPointer } from '@/editors/canvas/pointers/hooks/use-send-pointer';
import { useCollabAwareness } from '@/shared/collab';
import { cx } from '@/ui';

export interface CanvasPointersProps {
  /** 포인터를 따라갈 캔버스 바탕 */
  scope: RefObject<HTMLElement | null>;
  /** 보고 있는 페이지. 같은 페이지끼리만 보인다 */
  page: string;
  /** 편집기가 친 글자를 이어 받는 중인지(FL-5) */
  isTyping: (() => boolean) | undefined;
}

function PointerLayer({
  scope,
  page,
  isTyping,
  awareness,
}: CanvasPointersProps & { awareness: Awareness }) {
  const pointer = useOwnPointer(scope);
  useSendPointer(pointer, awareness, page);
  return (
    <div
      className={cx(
        'pointer-events-none absolute inset-0 z-canvas-overlay overflow-hidden',
        CAPTURE_SKIP_CLASS,
      )}
    >
      <RemotePointers awareness={awareness} page={page} />
      <CursorChatLayer
        scope={scope}
        pointer={pointer}
        awareness={awareness}
        isTyping={isTyping}
      />
    </div>
  );
}

/** 캔버스 포인터 층: 팀원 마우스 포인터 · 이름표(CM-9)와 커서챗(CM-10). 문서 연결 밖이면 그리지 않는다 */
export function CanvasPointers(props: CanvasPointersProps) {
  const awareness = useCollabAwareness();
  return awareness ? (
    <PointerLayer key={props.page} {...props} awareness={awareness} />
  ) : null;
}
