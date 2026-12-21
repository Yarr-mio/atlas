import { useEffect } from 'react';
import type { CanvasCommentTool } from '@/editors/canvas/hooks/comment-tool';

const Key = { Comment: 'KeyC', Escape: 'Escape' } as const;

function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input, textarea, select, [contenteditable="true"]') !==
        null)
  );
}

/** 댓글 도구 단축키: C로 켜고 끄고, Esc로 끈다. 글을 쓰는 중이거나 조합 키면 넘긴다 */
export function useCommentToolKeys(tool: CanvasCommentTool | null): void {
  useEffect(() => {
    if (!tool) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        typing(event.target)
      ) {
        return;
      }
      if (event.code === Key.Comment) {
        tool.setActive(!tool.active);
      } else if (event.code === Key.Escape && tool.active) {
        tool.setActive(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool]);
}
