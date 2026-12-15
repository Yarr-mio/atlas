import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';
import { Image } from 'lucide-react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { boxStyle, nodeOpacity } from '@/editors/design-canvas/lib/node-style';
import { cx } from '@/ui';

/** 이미지 자리. 파일을 올리고 그리는 것은 이미지 넣기(CV-4)와 함께 붙인다 */
export function ImageNode({ image }: { image: ScreenNodeView }) {
  return (
    <div
      role="img"
      aria-label={image.name || SCREEN_NODE_LABEL[image.type]}
      data-screen-node={image.type}
      style={{
        width: image.width,
        height: image.height,
        ...nodeOpacity(image.design),
        ...boxStyle(image.design),
      }}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'flex items-center justify-center border border-dashed border-border-strong bg-surface-subtle text-icon-subtle [&_svg]:size-6',
      )}
    >
      <Image aria-hidden />
    </div>
  );
}
