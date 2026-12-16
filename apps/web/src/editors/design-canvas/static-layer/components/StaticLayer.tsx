import type { ScreenNodeView } from '@polaris/doc-model';
import { ScreenNodeType } from '@polaris/schema';
import { ScreenNode } from '@/editors/design-canvas/components/ScreenNode';
import { boxSize } from '@/editors/design-canvas/lib/canvas-nodes';
import { cx } from '@/ui';

export interface StaticLayerProps {
  node: ScreenNodeView;
  childrenOf: ReadonlyMap<string, readonly ScreenNodeView[]>;
  /** 카드 프레임 자신: 캔버스 위치를 버리고 왼쪽 위에 둔다 */
  root?: boolean;
}

/**
 * 레이어 하나와 그 하위를 디자인 캔버스와 같은 노드 그림(ScreenNode)으로 그린다(미리보기 · 스토리보드 작은 그림).
 * 위치는 부모 기준, 프레임은 자식을 모서리째 자른다(이름표도 잘려 안 보인다)
 */
export function StaticLayer({ node, childrenOf, root }: StaticLayerProps) {
  const frame = node.type === ScreenNodeType.enum.frame;
  return (
    <div
      data-static-layer={node.id}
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
        <StaticLayer key={child.id} node={child} childrenOf={childrenOf} />
      ))}
    </div>
  );
}
