import type { FixedDocTextOp } from '@polaris/schema';
import type { FixedOpRun } from '@/modules/dev-doc/fixed-doc-op-run.ts';
import { applyMarkdownEdit } from '@/modules/dev-doc/markdown-edit.ts';
import {
  editableMarkdown,
  writeEditedMarkdown,
} from '@/modules/dev-doc/markdown-section-range.ts';

/** 고정 문서에 딸린 Markdown 글(아키텍처 설명 · 실행 배포 절차)을 부분 수정한다 */
export function applyTextOp(run: FixedOpRun, op: FixedDocTextOp): null {
  const { change, inverseOp } = applyMarkdownEdit(
    editableMarkdown(run.doc),
    op,
  );
  writeEditedMarkdown(run.doc, change);
  run.inverseOps.push(inverseOp);
  return null;
}
