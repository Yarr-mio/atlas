import { type RefObject, useEffect } from 'react';
import type { CanvasCommentTool } from '@/editors/canvas/hooks/comment-tool';
import { isEditorTarget } from '@/shared/editor-target';

const Key = { Comment: 'KeyC', Escape: 'Escape' } as const;

/** 이 캔버스(또는 아무것도 잡지 않은 화면)에서, 입력칸 · 열린 창 밖으로 온 조합 없는 키인지 */
function isCanvasKey(event: KeyboardEvent, scope: Element | null): boolean {
  return (
    !event.defaultPrevented &&
    !event.repeat &&
    !event.isComposing &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    isEditorTarget(event.target, scope)
  );
}

/**
 * 댓글 도구 단축키: C로 켜고 끄고, 켜져 있으면 Esc로 끈다. 편집기 단축키보다 먼저(capture) 받아
 * 처리한 키는 막는다(흐름의 "빈 캔버스에서 바로 타자"가 같은 C로 글 상자를 열지 않게, FL-5)
 */
export function useCommentToolKeys(
  tool: CanvasCommentTool | null,
  scope: RefObject<Element | null>,
): void {
  useEffect(() => {
    if (!tool) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (!isCanvasKey(event, scope.current)) {
        return;
      }
      if (event.code === Key.Comment) {
        tool.setActive(!tool.active);
      } else if (event.code === Key.Escape && tool.active) {
        tool.setActive(false);
      } else {
        return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [tool, scope]);
}
