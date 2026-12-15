import { SCREEN_NODE_LABEL, type ScreenNodeView } from '@polaris/doc-model';
import { Image } from 'lucide-react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { useImageUrl } from '@/editors/design-canvas/hooks/image-url-context';
import { boxStyle, nodeOpacity } from '@/editors/design-canvas/lib/node-style';
import { cx } from '@/ui';

/** 이미지(CV-4): 올린 파일을 상자에 맞춰 그린다. 주소를 받기 전 · 파일 없음은 점선 자리 */
export function ImageNode({ image }: { image: ScreenNodeView }) {
  const url = useImageUrl(image.asset);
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
        'flex items-center justify-center overflow-hidden',
        !url &&
          'border border-dashed border-border-strong bg-surface-subtle text-icon-subtle [&_svg]:size-6',
      )}
    >
      {url ? (
        <img
          src={url}
          alt=""
          draggable={false}
          className="pointer-events-none size-full object-cover"
        />
      ) : (
        <Image aria-hidden />
      )}
    </div>
  );
}
