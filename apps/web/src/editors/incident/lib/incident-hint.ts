import { QA_INCIDENT_PLACEHOLDER } from '@polaris/schema';
import type { Node } from 'prosemirror-model';
import { emptyDocHint, type HintSpot } from '@/editors/blocks';

const LABEL_END = ':';
const EMPTY_BODY_HINT = '내용을 입력하세요. /로 블록 넣기';

/** 문단 안 글 조각, 칸처럼 글이 아닌 것은 text가 null */
export interface InlineRun {
  readonly text: string | null;
  readonly strong: boolean;
}

function isLabel(run: InlineRun | undefined): boolean {
  return (
    run?.strong === true && (run.text?.trimEnd().endsWith(LABEL_END) ?? false)
  );
}

/** 굵은 이름표를 뺀 입력이 없는 문단인지, 회색 안내를 보일 조건 */
export function isUnfilled(runs: readonly InlineRun[]): boolean {
  const rest = isLabel(runs[0]) ? runs.slice(1) : runs;
  return rest.every(({ text }) => text !== null && text.trim() === '');
}

function runsOf(paragraph: Node): InlineRun[] {
  const { strong } = paragraph.type.schema.marks;
  return paragraph.children.map((child) => ({
    text: child.text ?? null,
    strong: strong?.isInSet(child.marks) !== undefined,
  }));
}

/** 템플릿 안내가 남은 문단 자리, 본문이 비면 기본 안내 하나 */
export function incidentHints(doc: Node): HintSpot[] {
  const spots: HintSpot[] = [];
  doc.descendants((node, pos) => {
    const text: unknown = node.attrs[QA_INCIDENT_PLACEHOLDER];
    if (typeof text === 'string' && isUnfilled(runsOf(node))) {
      spots.push({ from: pos, to: pos + node.nodeSize, text });
    }
    return !node.isTextblock;
  });
  const empty = spots.length === 0 ? emptyDocHint(doc, EMPTY_BODY_HINT) : null;
  return empty ? [empty] : spots;
}
