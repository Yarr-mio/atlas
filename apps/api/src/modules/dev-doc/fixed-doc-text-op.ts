import { markdownSections } from '@polaris/doc-model';
import type { FixedDocTextOp } from '@polaris/schema';
import {
  type FixedOpRun,
  rejectEdit,
} from '@/modules/dev-doc/fixed-doc-op-run.ts';
import { applyMarkdownEdit } from '@/modules/dev-doc/markdown-edit.ts';
import {
  editableMarkdown,
  writeEditedMarkdown,
} from '@/modules/dev-doc/markdown-section-range.ts';

/** 역연산에는 이웃 절의 글이 통째로 담긴다. 긴 글을 한 요청에서 여러 번 고치면 요청보다 훨씬 커진다 */
const INVERSE_TEXT_MAX = 2_000_000;
const INVERSE_TOO_LARGE =
  '긴 글을 한 번에 여러 번 고쳐 되돌리기 기록이 너무 큽니다. 나누어 보내세요.';

const HEADING_IN_CONTENT =
  'content에는 H2 제목(##)을 넣을 수 없습니다. 제목마다 연산을 나누세요. 한 연산에 제목이 여럿이면 되돌릴 수 없습니다.';

/** 역연산은 제목 하나의 절을 찾아 되돌린다. 제목이 더 들어가면 요청 전체를 되돌리지 못한다 */
function assertOneSection(op: FixedDocTextOp): void {
  if (
    'content' in op &&
    markdownSections(op.content).some(({ heading }) => heading)
  ) {
    throw rejectEdit(HEADING_IN_CONTENT);
  }
}

const lengthOf = (op: object): number =>
  Object.values(op).reduce<number>(
    (sum, value) => sum + (typeof value === 'string' ? value.length : 0),
    0,
  );

/** 한 번 고치는 것은 edit_dev_doc처럼 글이 길어도 받는다 */
function assertInverseFits({ inverseOps }: FixedOpRun): void {
  const total = inverseOps.reduce((sum, op) => sum + lengthOf(op), 0);
  if (inverseOps.length > 1 && total > INVERSE_TEXT_MAX) {
    throw rejectEdit(INVERSE_TOO_LARGE);
  }
}

/** 고정 문서에 딸린 Markdown 글(아키텍처 설명 · 실행 배포 절차)을 부분 수정한다 */
export function applyTextOp(run: FixedOpRun, op: FixedDocTextOp): null {
  assertOneSection(op);
  const { change, inverseOp } = applyMarkdownEdit(
    editableMarkdown(run.doc),
    op,
  );
  writeEditedMarkdown(run.doc, change);
  run.inverseOps.push(inverseOp);
  assertInverseFits(run);
  return null;
}
