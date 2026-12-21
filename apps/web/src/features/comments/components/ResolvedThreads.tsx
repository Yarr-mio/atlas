import type { CommentThread } from '@polaris/schema';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Button } from '@/ui';

export function resolvedToggleLabel(count: number): string {
  return `해결된 댓글 ${count}개 보기`;
}

export interface ResolvedThreadsProps {
  threads: readonly CommentThread[];
  busy: boolean;
  renderThread: (thread: CommentThread) => ReactNode;
  onReopen: (threadId: string) => void;
}

/** `해결된 댓글 n개 보기`(CM-4 · AC-PE-24): 펼치면 해결된 대화와 `다시 열기` */
export function ResolvedThreads({
  threads,
  busy,
  renderThread,
  onReopen,
}: ResolvedThreadsProps) {
  const [shown, setShown] = useState(false);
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
        threads.map((thread) => (
          <div
            key={thread.id}
            className="flex flex-col gap-2 rounded-control bg-surface-muted p-2"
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
        ))}
    </>
  );
}
