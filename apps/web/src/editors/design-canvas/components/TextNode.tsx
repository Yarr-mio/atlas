import type { ScreenNodeView } from '@polaris/doc-model';
import {
  CANVAS_DRAG_HANDLE_CLASS,
  flowWebFont,
  textStyle,
} from '@/editors/canvas';
import { nodeOpacity } from '@/editors/design-canvas/lib/node-style';
import { useTextEditing } from '@/editors/design-canvas/tools';
import { useWebFont } from '@/shared/fonts';
import { cx } from '@/ui';

/**
 * 텍스트: 상자 크기 안에 줄바꿈해 그린다. 글자 속성이 없으면 본문 글자. 고른 글꼴은 쓰일 때 받는다.
 * 더블클릭하면 고치고(CV-5), 고치는 동안은 입력칸이 대신 보인다
 */
export function TextNode({ text }: { text: ScreenNodeView }) {
  useWebFont(flowWebFont(text.design.font));
  const { editingId, edit } = useTextEditing();
  const editing = editingId === text.id;
  return (
    <div
      data-screen-node={text.type}
      onDoubleClick={() => edit(text.id)}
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
      {editing ? null : text.text}
    </div>
  );
}
