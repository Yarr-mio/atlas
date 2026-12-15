import type { ScreenNodeView } from '@polaris/doc-model';
import { CANVAS_DRAG_HANDLE_CLASS, textStyle } from '@/editors/canvas';
import { nodeOpacity } from '@/editors/design-canvas/lib/node-style';
import { cx } from '@/ui';

/** 텍스트: 상자 크기 안에 줄바꿈해 그린다. 글자 속성이 없으면 본문 글자 */
export function TextNode({ text }: { text: ScreenNodeView }) {
  return (
    <div
      data-screen-node={text.type}
      style={{
        width: text.width,
        height: text.height,
        ...nodeOpacity(text.design),
        ...textStyle(text.design),
      }}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'whitespace-pre-wrap break-words text-body text-text',
      )}
    >
      {text.text}
    </div>
  );
}
