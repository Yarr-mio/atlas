import type { ScreenNodeView } from '@polaris/doc-model';
import type { ScreenNodeType } from '@polaris/schema';

/** 단위 테스트용 레이어 노드 */
export function viewOf(
  id: string,
  type: ScreenNodeType,
  parent: string | null,
  fields: Pick<ScreenNodeView, 'x' | 'y' | 'width' | 'height'> &
    Partial<ScreenNodeView>,
): ScreenNodeView {
  return {
    id,
    type,
    name: id,
    parent,
    depth: 0,
    index: 0,
    siblingCount: 1,
    design: {},
    ...fields,
  };
}

/** 화면 F(100,100 400×800) > 그룹 G(20,20 200×100) > 사각형 R(10,10 50×50), F > 텍스트 T, 최상위 메모 M, 빈 화면 E */
export const NODES: readonly ScreenNodeView[] = [
  viewOf('F', 'frame', null, { x: 100, y: 100, width: 400, height: 800 }),
  viewOf('G', 'group', 'F', { x: 20, y: 20, width: 200, height: 100 }),
  viewOf('R', 'rectangle', 'G', { x: 10, y: 10, width: 50, height: 50 }),
  viewOf('T', 'text', 'F', { x: 20, y: 300, width: 120, height: 24 }),
  viewOf('M', 'rectangle', null, { x: 600, y: 100, width: 100, height: 60 }),
  viewOf('E', 'frame', null, { x: 800, y: 100, width: 390, height: 844 }),
];
