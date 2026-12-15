import { useViewport } from '@xyflow/react';
import { type KeyboardEvent, useCallback, useState } from 'react';
import { flowWebFont, textStyle } from '@/editors/canvas';
import type {
  TextDraft,
  TextResult,
} from '@/editors/design-canvas/tools/hooks/use-text-draft';
import { useWebFont } from '@/shared/fonts';
import { useFinishOnce } from '@/shared/use-finish-once';

const Key = { Enter: 'Enter', Escape: 'Escape' } as const;

/**
 * 입력칸 크기(캔버스 px). offsetWidth는 정수로 내림해 저장한 상자가 글보다 조금 좁아져 줄이 바뀌므로,
 * 화면 크기를 배율로 나눠 올림한다
 */
function canvasSize(field: HTMLTextAreaElement, zoom: number) {
  const box = field.getBoundingClientRect();
  return {
    width: Math.ceil(box.width / zoom),
    height: Math.ceil(box.height / zoom),
  };
}

export interface TextEditorOverlayProps {
  draft: TextDraft;
  onDone: (result: TextResult) => void;
}

/**
 * 텍스트 입력칸. 캔버스 노드 저장소를 거치지 않고 누른 그 렌더에서 바로 그려 포커스를 받으므로,
 * 누르자마자 친 한글 조합 첫 글자도 이 칸으로 들어간다(#126 흐름 교훈). 위치 · 배율은 캔버스를 따른다.
 * Enter · Esc · 바깥 누름으로 끝내고 Shift+Enter는 줄바꿈
 */
export function TextEditorOverlay({ draft, onDone }: TextEditorOverlayProps) {
  const { x, y, zoom } = useViewport();
  const [value, setValue] = useState(draft.initial);
  // 리뷰(2026-12-17): 한 번만 끝내기 가드를 shared/use-finish-once로 옮겼다
  const finishOnce = useFinishOnce(onDone);
  useWebFont(flowWebFont(draft.design.font));
  const focusOnMount = useCallback((field: HTMLTextAreaElement | null) => {
    if (field && document.activeElement !== field) {
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
    }
  }, []);
  const finish = (field: HTMLTextAreaElement) =>
    finishOnce({ text: field.value, ...canvasSize(field, zoom) });
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    event.stopPropagation();
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (
      (event.key === Key.Enter && !event.shiftKey) ||
      event.key === Key.Escape
    ) {
      event.preventDefault();
      finish(event.currentTarget);
    }
  };
  return (
    <textarea
      ref={focusOnMount}
      aria-label="텍스트 내용"
      rows={1}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={(event) => finish(event.currentTarget)}
      style={{
        left: draft.at.x * zoom + x,
        top: draft.at.y * zoom + y,
        transform: `scale(${zoom})`,
        ...(draft.width === undefined ? {} : { width: draft.width }),
        ...textStyle(draft.design),
      }}
      className="nodrag nopan nowheel absolute z-[5] origin-top-left resize-none overflow-hidden whitespace-pre-wrap bg-transparent p-0 text-body text-text outline-1 outline-canvas-selection field-sizing-content"
    />
  );
}
