import type { PrdNode } from '@polaris/schema';
import { useLayoutEffect, useRef } from 'react';
import { cellBlocksDom } from '@/editors/policy/lib/cell-blocks-dom';

export interface CellBlocksProps {
  blocks: readonly PrdNode[];
  /** 블록을 그릴 수 없을 때 보일 평문 */
  fallback: string;
}

/**
 * 편집 중이 아닌 셀 내용(POL-21): 셀마다 편집기를 띄우지 않고 블록을 읽기 전용 DOM으로 그린다.
 * 편집기와 같은 모양이 되도록 편집기 class(block-editor · ProseMirror)를 붙인다
 */
export function CellBlocks({ blocks, fallback }: CellBlocksProps) {
  const ref = useRef<HTMLDivElement>(null);
  const content = JSON.stringify(blocks);

  useLayoutEffect(() => {
    const dom = cellBlocksDom(JSON.parse(content) as PrdNode[]);
    ref.current?.replaceChildren(dom ?? document.createTextNode(fallback));
  }, [content, fallback]);

  return (
    <div className="block-editor policy-cell">
      <div ref={ref} className="ProseMirror" />
    </div>
  );
}
