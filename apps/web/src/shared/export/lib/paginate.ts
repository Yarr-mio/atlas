/** 쪽에 나눌 블록 하나: 높이(px)와, 다음 블록과 같은 쪽에 둘지(제목) */
export interface PageBlock {
  readonly height: number;
  readonly keepWithNext: boolean;
}

/**
 * 블록을 위에서부터 쪽에 채운다(블록 사이 gap). 돌려주는 값은 쪽마다 블록 번호.
 * 제목은 다음 블록과 함께 들어가지 않으면 다음 쪽으로 넘긴다. 한 쪽보다 긴 블록은 혼자 한 쪽을 쓴다(그 쪽이 길어진다)
 */
export function paginate(
  blocks: readonly PageBlock[],
  pageHeight: number,
  gap: number,
): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  blocks.forEach((block, index) => {
    const current = pages[pages.length - 1]!;
    const start = current.length === 0 ? 0 : used + gap;
    const next = blocks[index + 1];
    const needed =
      block.keepWithNext && next
        ? block.height + gap + next.height
        : block.height;
    if (current.length > 0 && start + needed > pageHeight) {
      pages.push([index]);
      used = block.height;
      return;
    }
    current.push(index);
    used = start + block.height;
  });
  return pages.filter((page) => page.length > 0);
}
