import type { Node } from 'prosemirror-model';
import { isEmptyParagraph } from '@/editors/blocks/lib/block-schema';

/** 회색 안내를 띄울 빈 문단 자리 */
export interface HintSpot {
  readonly from: number;
  readonly to: number;
  readonly text: string;
}

/** 문서마다 안내를 띄울 자리를 정한다(PRD는 절 안내 · 처음 값 소제목 안내) */
export type HintsOf = (doc: Node) => HintSpot[];

/** 본문이 빈 문단 하나뿐이면 그 문단에 안내 하나 */
export function emptyDocHint(doc: Node, text: string): HintSpot | null {
  return doc.childCount === 1 && isEmptyParagraph(doc.firstChild)
    ? { from: 0, to: doc.firstChild.nodeSize, text }
    : null;
}
