import type { ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { ScreenNode } from '@/editors/design-canvas/components/ScreenNode';
import { boxSize } from '@/editors/design-canvas/lib/canvas-nodes';
import { cx } from '@/ui';

export interface ThumbnailLayerProps {
  node: ScreenNodeView;
  childrenOf: ReadonlyMap<string, readonly ScreenNodeView[]>;
  /** 그림 맨 위 프레임: 캔버스 위치를 버리고 왼쪽 위에 둔다 */
  root?: boolean;
}

/**
 * 레이어 하나와 하위를 디자인 캔버스와 같은 노드 그림(ScreenNode)으로 그린다. 위치는 부모 기준,
 * 프레임은 자식을 모서리째 자른다(이름표도 잘려 안 보인다)
 */
export function ThumbnailLayer({
  node,
  childrenOf,
  root,
}: ThumbnailLayerProps) {
  const frame = node.type === ScreenNodeType.enum.frame;
  return (
    <div
      style={{
        left: root ? 0 : node.x,
        top: root ? 0 : node.y,
        ...boxSize(node),
        ...(frame ? { borderRadius: node.design.cornerRadius } : {}),
      }}
      className={cx('absolute', frame && 'overflow-hidden')}
    >
      <ScreenNode id={node.id} />
      {(childrenOf.get(node.id) ?? []).map((child) => (
        <ThumbnailLayer key={child.id} node={child} childrenOf={childrenOf} />
      ))}
    </div>
  );
}
