import { HttpStatus } from '@nestjs/common';
import { type DocumentInverseOp, ErrorCode } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import {
  appendSection,
  applyChange,
  insertSectionBefore,
  type MarkdownChange,
  type MarkdownSectionRange,
  markdownSectionRanges,
  removeRange,
  replaceBody,
  uniqueIndexOf,
} from '@/modules/dev-doc/markdown-section-range.ts';

type MarkdownInverseOp = Extract<
  DocumentInverseOp,
  { kind: 'markdown_replace' }
>;

const REVERT_CONFLICT =
  '해당 구간이 이후에 수정되어 자동으로 되돌릴 수 없습니다.';

function conflictError(): AppError {
  return new AppError(
    ErrorCode.DocumentRevertConflict,
    HttpStatus.CONFLICT,
    REVERT_CONFLICT,
  );
}

function replaceSingleOrConflict(
  haystack: string,
  needle: string,
  text: string,
): MarkdownChange {
  const start = uniqueIndexOf(haystack, needle);
  if (start === null) {
    throw conflictError();
  }
  return { start, end: start + needle.length, text };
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

function revertSectionDelete(
  markdown: string,
  op: MarkdownInverseOp,
): MarkdownChange {
  const sections = markdownSectionRanges(markdown);
  const insertAt = findSectionInsertIndex(
    sections.map((s) => s.body.trimEnd()),
    op.contextBefore ?? '',
    op.contextAfter ?? '',
  );
  const next = sections[insertAt];
  return next
    ? insertSectionBefore(next, op.before)
    : appendSection(markdown, op.before);
}

function restoreInText(
  haystack: string,
  anchor: string,
  restored: string,
): MarkdownChange {
  if (anchor === '') {
    if (haystack.trimEnd() === '') {
      return { start: 0, end: haystack.length, text: restored };
    }
    throw conflictError();
  }
  return replaceSingleOrConflict(haystack, anchor, restored);
}

function findSingleSection(
  markdown: string,
  title: string,
): MarkdownSectionRange | null {
  const matching = markdownSectionRanges(markdown).filter(
    (s) => s.heading && s.title === title,
  );
  return matching.length === 1 ? matching[0]! : null;
}

function revertInlineDelete(
  markdown: string,
  op: MarkdownInverseOp,
): MarkdownChange {
  const ctxBefore = op.contextBefore ?? '';
  const ctxAfter = op.contextAfter ?? '';
  const anchor = ctxBefore + ctxAfter;
  const restored = `${ctxBefore}${op.before}${ctxAfter}`;
  if (!op.sectionTitle) {
    return restoreInText(markdown, anchor, restored);
  }
  const target = findSingleSection(markdown, op.sectionTitle);
  if (!target) {
    throw conflictError();
  }
  const { body } = target;
  return replaceBody(
    target,
    applyChange(body, restoreInText(body, anchor, restored)),
  );
}

function revertInSection(
  markdown: string,
  op: MarkdownInverseOp,
): MarkdownChange | null {
  const target = op.sectionTitle
    ? findSingleSection(markdown, op.sectionTitle)
    : null;
  if (!target) {
    return null;
  }
  const { body } = target;
  if (op.before === '' && body.trimEnd() === op.after.trimEnd()) {
    return removeRange(markdown, target.start, target.end);
  }
  return replaceBody(
    target,
    applyChange(body, replaceSingleOrConflict(body, op.after, op.before)),
  );
}

/** markdown_replace 역연산이 바꿀 구간. 그 밖의 글자는 건드리지 않는다 */
export function markdownInverseChange(
  markdown: string,
  op: MarkdownInverseOp,
): MarkdownChange {
  if (op.after === '') {
    if (op.before === '') {
      return { start: 0, end: 0, text: '' };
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
  const change = replaceSingleOrConflict(markdown, op.after, op.before);
  return op.before === ''
    ? removeRange(markdown, change.start, change.end)
    : change;
}

/** markdown_replace 역연산을 현재 문서에 적용해 이전 상태로 되돌린다 */
export function applyMarkdownInverse(
  markdown: string,
  op: MarkdownInverseOp,
): string {
  return applyChange(markdown, markdownInverseChange(markdown, op));
}
