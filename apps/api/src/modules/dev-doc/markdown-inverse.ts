import { HttpStatus } from '@nestjs/common';
import { markdownSections } from '@polaris/doc-model';
import { type DocumentInverseOp, ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';

type MarkdownInverseOp = Extract<
  DocumentInverseOp,
  { kind: 'markdown_replace' }
>;

const REVERT_CONFLICT =
  '해당 구간이 이후에 수정되어 자동으로 되돌릴 수 없습니다.';
const SECTION_JOINER = '\n\n';

function conflictError(): AppError {
  return new AppError(
    ErrorCode.DocumentRevertConflict,
    HttpStatus.CONFLICT,
    REVERT_CONFLICT,
  );
}

function joinBodies(bodies: readonly string[]): string {
  const trimmed = bodies.map((b) => b.trimEnd()).filter((b) => b !== '');
  return trimmed.length === 0 ? '' : `${trimmed.join(SECTION_JOINER)}\n`;
}

function replaceSingleOrConflict(
  haystack: string,
  needle: string,
  replacement: string,
): string {
  if (needle === '') {
    throw conflictError();
  }
  const first = haystack.indexOf(needle);
  if (first === -1 || haystack.indexOf(needle, first + 1) !== -1) {
    throw conflictError();
  }
  return (
    haystack.slice(0, first) +
    replacement +
    haystack.slice(first + needle.length)
  );
}

function uniqueMatchIndex(
  bodies: readonly string[],
  target: string,
): number | null {
  if (target === '') {
    return null;
  }
  const matches = bodies
    .map((body, idx) => (body === target ? idx : -1))
    .filter((idx) => idx !== -1);
  return matches.length === 1 ? matches[0]! : null;
}

function findSectionInsertIndex(
  bodies: readonly string[],
  contextBefore: string,
  contextAfter: string,
): number {
  const beforeIdx = uniqueMatchIndex(bodies, contextBefore);
  const afterIdx = uniqueMatchIndex(bodies, contextAfter);
  if (contextBefore && contextAfter) {
    if (beforeIdx !== null && afterIdx === beforeIdx + 1) {
      return afterIdx;
    }
    throw conflictError();
  }
  const slot = beforeIdx !== null ? beforeIdx + 1 : afterIdx;
  if (slot !== null) {
    return slot;
  }
  if (bodies.length === 0 && !contextBefore && !contextAfter) {
    return 0;
  }
  throw conflictError();
}

function revertSectionDelete(markdown: string, op: MarkdownInverseOp): string {
  const bodies = markdownSections(markdown).map((s) => s.body.trimEnd());
  const insertAt = findSectionInsertIndex(
    bodies,
    op.contextBefore ?? '',
    op.contextAfter ?? '',
  );
  return joinBodies([
    ...bodies.slice(0, insertAt),
    op.before,
    ...bodies.slice(insertAt),
  ]);
}

function restoreInText(
  haystack: string,
  anchor: string,
  restored: string,
): string {
  if (anchor === '') {
    if (haystack.trimEnd() === '') {
      return restored;
    }
    throw conflictError();
  }
  return replaceSingleOrConflict(haystack, anchor, restored);
}

function revertInlineDelete(markdown: string, op: MarkdownInverseOp): string {
  const ctxBefore = op.contextBefore ?? '';
  const ctxAfter = op.contextAfter ?? '';
  const anchor = ctxBefore + ctxAfter;
  const restored = `${ctxBefore}${op.before}${ctxAfter}`;
  if (!op.sectionTitle) {
    return restoreInText(markdown, anchor, restored);
  }
  const sections = markdownSections(markdown);
  const matching = sections.filter(
    (s) => s.heading && s.title === op.sectionTitle,
  );
  if (matching.length !== 1) {
    throw conflictError();
  }
  const target = matching[0]!;
  const nextBody = restoreInText(target.body, anchor, restored);
  return joinBodies(sections.map((s) => (s === target ? nextBody : s.body)));
}

function revertInSection(
  markdown: string,
  op: MarkdownInverseOp,
): string | null {
  if (!op.sectionTitle) {
    return null;
  }
  const sections = markdownSections(markdown);
  const matching = sections.filter(
    (s) => s.heading && s.title === op.sectionTitle,
  );
  if (matching.length !== 1) {
    return null;
  }
  const target = matching[0]!;
  if (op.before === '' && target.body.trimEnd() === op.after.trimEnd()) {
    return joinBodies(sections.filter((s) => s !== target).map((s) => s.body));
  }
  const nextBody = replaceSingleOrConflict(target.body, op.after, op.before);
  return joinBodies(sections.map((s) => (s === target ? nextBody : s.body)));
}

/** markdown_replace 역연산을 현재 문서에 적용해 이전 상태로 되돌린다 */
export function applyMarkdownInverse(
  markdown: string,
  op: MarkdownInverseOp,
): string {
  if (op.after === '') {
    if (op.before === '') {
      return markdown;
    }
    if (op.sectionIndex !== undefined) {
      return revertSectionDelete(markdown, op);
    }
    if (op.contextBefore !== undefined || op.contextAfter !== undefined) {
      return revertInlineDelete(markdown, op);
    }
    throw conflictError();
  }
  const bySection = revertInSection(markdown, op);
  if (bySection !== null) {
    return bySection;
  }
  const replaced = replaceSingleOrConflict(markdown, op.after, op.before);
  return op.before === '' ? joinBodies([replaced]) : replaced;
}
