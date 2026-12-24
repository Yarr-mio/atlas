import { useViewport } from '@xyflow/react';
import { MousePointer2 } from 'lucide-react';
import type { Awareness } from 'y-protocols/awareness';
import { useRemotePointers } from '@/editors/canvas/pointers/hooks/use-remote-pointers';
import type { RemotePointer } from '@/editors/canvas/pointers/lib/remote-pointers';
import { PRESENCE_TOKEN } from '@/ui';

export const REMOTE_POINTER_TEST_ID = 'canvas-remote-pointer';
export const REMOTE_CHAT_TEST_ID = 'canvas-remote-chat';

interface RemotePointerMarkProps {
  pointer: RemotePointer;
  /** 층 왼쪽 위에서 잰 자리(px) */
  left: number;
  top: number;
}

/** 팀원 포인터 하나: 그 사람 색 화살표 + 이름표, 한마디가 있으면 이름 아래. 한마디는 글자로만 그린다 */
function RemotePointerMark({ pointer, left, top }: RemotePointerMarkProps) {
  const { user, chat } = pointer;
  const color = `var(--color-${PRESENCE_TOKEN[user.color]})`;
  return (
    <div
      data-testid={REMOTE_POINTER_TEST_ID}
      className="absolute top-0 left-0"
      style={{ transform: `translate(${left}px, ${top}px)` }}
    >
      {/* 화살표 끝이 가리키는 자리에 오도록 아이콘 안쪽 여백만큼 당긴다 */}
      <MousePointer2
        className="absolute -top-0.75 -left-0.75 size-5"
        style={{ color }}
        fill="currentColor"
      />
      <div
        className="absolute top-4 left-3 flex w-max max-w-60 flex-col rounded-control px-2 py-0.5 text-text-inverse"
        style={{ backgroundColor: color }}
      >
        <span className="truncate text-tiny font-semibold">{user.name}</span>
        {chat && (
          <span
            data-testid={REMOTE_CHAT_TEST_ID}
            className="pb-0.5 text-body-sm wrap-anywhere"
          >
            {chat.text}
          </span>
        )}
      </div>
    </div>
  );
}

export interface RemotePointersProps {
  awareness: Awareness;
  page: string;
}

/** 팀원 포인터들(CM-9). 캔버스 좌표를 내 배율 · 화면 위치로 바꿔 그린다. 화면 읽기에서는 뺀다 */
export function RemotePointers({ awareness, page }: RemotePointersProps) {
  const pointers = useRemotePointers(awareness, page);
  const { x, y, zoom } = useViewport();
  return (
    <div aria-hidden>
      {pointers.map((pointer) => (
        <RemotePointerMark
          key={pointer.clientId}
          pointer={pointer}
          left={pointer.x * zoom + x}
          top={pointer.y * zoom + y}
        />
      ))}
    </div>
  );
}
