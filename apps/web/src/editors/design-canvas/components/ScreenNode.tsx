import type { ScreenNodeView } from '@polaris/doc-model';
import type { ScreenNodeType } from '@polaris/schema';
import type { ReactNode } from 'react';
import '@/editors/design-canvas/components/screen-node.css';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { FrameNode } from '@/editors/design-canvas/components/FrameNode';
import { ImageNode } from '@/editors/design-canvas/components/ImageNode';
import { ShapeNode } from '@/editors/design-canvas/components/ShapeNode';
import { StrokeNode } from '@/editors/design-canvas/components/StrokeNode';
import { TextNode } from '@/editors/design-canvas/components/TextNode';
import { useScreenNode } from '@/editors/design-canvas/hooks/design-canvas-context';

/** 그룹: 자기 모양 없이 자리만 잡는다 */
function GroupNode({ group }: { group: ScreenNodeView }) {
  return (
    <div
      role="group"
      aria-label={group.name}
      data-screen-node={group.type}
      style={{ width: group.width, height: group.height }}
      className={CANVAS_DRAG_HANDLE_CLASS}
    />
  );
}

const shape = (node: ScreenNodeView) => <ShapeNode shape={node} />;
const stroke = (node: ScreenNodeView) => <StrokeNode stroke={node} />;

const RENDER: Readonly<
  Record<ScreenNodeType, (node: ScreenNodeView) => ReactNode>
> = {
  frame: (node) => <FrameNode frame={node} />,
  group: (node) => <GroupNode group={node} />,
  rectangle: shape,
  ellipse: shape,
  diamond: shape,
  line: stroke,
  arrow: stroke,
  freehand: stroke,
  text: (node) => <TextNode text={node} />,
  image: (node) => <ImageNode image={node} />,
};

/** 레이어 노드 하나를 종류별 모양으로 그린다 */
export function ScreenNode({ id }: { id: string }) {
  const node = useScreenNode(id);
  return node ? RENDER[node.type](node) : null;
}
