import type { ScreenNodeView } from '@polaris/doc-model';
import { DESIGN_GRID, NumberField } from '@/editors/canvas';
import { useScreenWriter } from '@/editors/design-canvas/panel/hooks/use-screen-writer';

/** 너비 · 높이 입력(CV-14). 비우면 그대로 둔다 */
export function SizeFields({ node }: { node: ScreenNodeView }) {
  const write = useScreenWriter(node.id);
  return (
    <div className={DESIGN_GRID}>
      <NumberField
        label="너비"
        suffix="px"
        value={node.width}
        onChange={(width) => width !== null && write.size({ width })}
      />
      <NumberField
        label="높이"
        suffix="px"
        value={node.height}
        onChange={(height) => height !== null && write.size({ height })}
      />
    </div>
  );
}
