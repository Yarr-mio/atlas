import type { CommentThread } from '@polaris/schema';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Button, cx } from '@/ui';

export function resolvedToggleLabel(count: number): string {
  return `해결된 댓글 ${count}개 보기`;
}

export interface ResolvedThreadsProps {
  threads: readonly CommentThread[];
  /** 링크로 연 대화(CM-6). 이 목록에 있으면 펼친 채 그 대화로 스크롤 · 강조한다 */
  linkedId?: string | null;
  busy: boolean;
  renderThread: (thread: CommentThread) => ReactNode;
  onReopen: (threadId: string) => void;
}

const scrollIntoView = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: 'nearest' });

/** `해결된 댓글 n개 보기`(CM-4 · AC-PE-24): 펼치면 해결된 대화와 `다시 열기` */
export function ResolvedThreads({
  threads,
  linkedId = null,
  busy,
  renderThread,
  onReopen,
}: ResolvedThreadsProps) {
  const linked = threads.some(({ id }) => id === linkedId) ? linkedId : null;
  const [shown, setShown] = useState(linked !== null);
  const [opened, setOpened] = useState(linked);
  if (linked !== opened) {
    setOpened(linked);
    if (linked) {
      setShown(true);
    }
  }
  if (threads.length === 0) {
    return null;
  }
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        aria-expanded={shown}
        onClick={() => setShown((value) => !value)}
      >
        {resolvedToggleLabel(threads.length)}
      </Button>
      {shown &&
        threads.map((thread) => {
          const current = thread.id === linked;
          return (
            <div
              key={thread.id}
              ref={current ? scrollIntoView : undefined}
              aria-current={current || undefined}
              className={cx(
                'flex flex-col gap-2 rounded-control bg-surface-muted p-2',
                current && 'outline-2 outline-accent',
              )}
            >
              {renderThread(thread)}
              <Button
                variant="secondary"
                size="sm"
                className="self-end"
                disabled={busy}
                onClick={() => onReopen(thread.id)}
              >
                다시 열기
              </Button>
            </div>
          );
        })}
    </>
  );
}
