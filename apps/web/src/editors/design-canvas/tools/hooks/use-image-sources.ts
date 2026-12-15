import type { ScreenPoint } from '@polaris/doc-model';
import { type RefObject, useEffect, useRef } from 'react';
import type { CanvasView } from '@/editors/canvas';
import { imageFiles } from '@/editors/design-canvas/tools/hooks/use-image-insert';

const TEXT_FIELD_SELECTOR = 'input, textarea, [contenteditable]';
const HALF = 2;

export interface ImageSourcesInput {
  scope: RefObject<HTMLElement | null>;
  viewRef: RefObject<CanvasView | null>;
  enabled: boolean;
  insert: (files: readonly File[], at: ScreenPoint) => boolean;
}

/** 보이는 화면 가운데(캔버스 좌표). 붙여넣기 · 이미지 도구가 놓는 자리 */
export function visibleCenter(view: CanvasView | null): ScreenPoint | null {
  const box = view?.visibleBox();
  return box
    ? { x: box.x + box.width / HALF, y: box.y + box.height / HALF }
    : null;
}

/** 이 편집기(또는 아무것도 잡지 않은 화면)의 입력칸 밖에서 한 붙여넣기인지 */
function isCanvasPaste(target: EventTarget | null, scope: Element): boolean {
  if (target instanceof Element && target.closest(TEXT_FIELD_SELECTOR)) {
    return false;
  }
  return (
    target === document.body ||
    (target instanceof Node && scope.contains(target))
  );
}

const hasFiles = (event: DragEvent) =>
  event.dataTransfer?.types.includes('Files') === true;

/** 이미지를 받는 곳: 캔버스에 끌어 놓기(놓은 자리) · 붙여넣기(보이는 가운데, 입력칸 밖일 때) */
export function useImageSources({
  scope,
  viewRef,
  enabled,
  insert,
}: ImageSourcesInput): void {
  const latest = useRef(insert);
  useEffect(() => {
    latest.current = insert;
  }, [insert]);
  useEffect(() => {
    const element = scope.current;
    if (!enabled || !element) {
      return undefined;
    }
    const onDragOver = (event: DragEvent) => {
      if (hasFiles(event)) {
        event.preventDefault();
      }
    };
    const onDrop = (event: DragEvent) => {
      const files = imageFiles(event.dataTransfer?.files ?? []);
      const view = viewRef.current;
      if (files.length === 0 || !view) {
        return;
      }
      event.preventDefault();
      latest.current(
        files,
        view.toCanvasPoint({ x: event.clientX, y: event.clientY }),
      );
    };
    const onPaste = (event: ClipboardEvent) => {
      if (!isCanvasPaste(event.target, element)) {
        return;
      }
      const files = imageFiles(event.clipboardData?.files ?? []);
      const at = visibleCenter(viewRef.current);
      if (files.length > 0 && at && latest.current(files, at)) {
        event.preventDefault();
      }
    };
    element.addEventListener('dragover', onDragOver);
    element.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      element.removeEventListener('dragover', onDragOver);
      element.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [scope, viewRef, enabled]);
}
