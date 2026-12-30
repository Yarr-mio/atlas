import { type PrdNode, PrdNodeType } from '@polaris/schema';
import { withoutTrailingBreaks } from './trailing-breaks.ts';

const N = PrdNodeType.enum;
const LINE_BREAK = '\n';

/** 글이 한 줄이 되는 블록. 목록 · 인용 같은 감싸개는 안의 블록이 줄이 된다 */
const TEXT_BLOCKS: ReadonlySet<string> = new Set([
  N.paragraph,
  N.heading,
  N.code_block,
]);

function inlineText(nodes: readonly PrdNode[]): string {
  return nodes
    .map((node) => {
      if ('text' in node) {
        return node.text;
      }
      return node.type === N.hard_break ? LINE_BREAK : '';
    })
    .join('');
}

function linesOf(nodes: readonly PrdNode[]): string[] {
  return nodes.flatMap((node) => {
    if (!('content' in node)) {
      return [];
    }
    return TEXT_BLOCKS.has(node.type)
      ? [inlineText(node.content)]
      : linesOf(node.content);
  });
}

/** 블록 본문 → 평문: 글 블록마다 한 줄. 끝의 빈 줄은 뺀다(코드 열 · 관계 이름표 · CSV 비교) */
export function blocksText(nodes: readonly PrdNode[]): string {
  return withoutTrailingBreaks(linesOf(nodes).join(LINE_BREAK));
}

/** 평문 → 블록 본문: 줄마다 문단 하나(CSV 가져오기) */
export function textBlocks(text: string): PrdNode[] {
  return text.split(LINE_BREAK).map((line) => ({
    type: N.paragraph,
    content: line === '' ? [] : [{ type: 'text', text: line }],
  }));
}
