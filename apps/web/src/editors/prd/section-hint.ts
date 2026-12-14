import type { Node } from 'prosemirror-model';
import { prdNodes } from '@/editors/prd/prd-schema';
import { withObjectParticle } from '@/shared/korean-particle';

const HINT_TAIL = '입력하세요. /로 블록 넣기';

/** 빈 본문 · 빈 소제목 아래 회색 안내(PRD-4 · C21): "개요를 입력하세요. /로 블록 넣기" */
export function inputHint(name: string): string {
  return `${withObjectParticle(name)} ${HINT_TAIL}`;
}

/** 안내를 띄울 빈 문단 자리 */
export interface HintSpot {
  readonly from: number;
  readonly to: number;
  readonly text: string;
}

function isEmptyParagraph(node: Node | null | undefined): node is Node {
  return node?.type === prdNodes.paragraph && node.content.size === 0;
}

/**
 * 본문이 빈 문단 하나뿐이면 절 안내 하나. 아니면 소제목 바로 아래 빈 문단마다 그 소제목의 안내
 * (5절 `포함 범위` · `제외 범위`, W4-D8)
 */
export function hintSpots(doc: Node, bodyHint: string): HintSpot[] {
  if (doc.childCount === 1 && isEmptyParagraph(doc.firstChild)) {
    return [{ from: 0, to: doc.firstChild.nodeSize, text: bodyHint }];
  }
  const spots: HintSpot[] = [];
  let previous: Node | null = null;
  doc.forEach((node, offset) => {
    const title =
      previous?.type === prdNodes.heading ? previous.textContent : '';
    if (title && isEmptyParagraph(node)) {
      spots.push({
        from: offset,
        to: offset + node.nodeSize,
        text: inputHint(title),
      });
    }
    previous = node;
  });
  return spots;
}
