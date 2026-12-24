import { HttpStatus } from '@nestjs/common';
import { markdownSections, type MarkdownSection } from '@polaris/doc-model';
import { type DocumentInverseOp, ErrorCode } from '@polaris/schema';
import { sha256Hex } from '@/common/crypto/token.ts';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';

const MarkdownEditOpKind = {
  ReplaceSection: 'replace_section',
  AppendSection: 'append_section',
  DeleteSection: 'delete_section',
  StrReplace: 'str_replace',
} as const;

export type MarkdownEditKind =
  (typeof MarkdownEditOpKind)[keyof typeof MarkdownEditOpKind];

export interface MarkdownEditOp {
  op: MarkdownEditKind;
  sectionTitle?: string;
  sectionIndex?: number;
  expectedSectionHash?: string;
  content?: string;
  appendToExisting?: boolean;
  oldStr?: string;
  newStr?: string;
}

export interface MarkdownEditResult {
  nextMarkdown: string;
  inverseOp: Extract<DocumentInverseOp, { kind: 'markdown_replace' }>;
}

const SECTION_NOT_FOUND = '대상 H2 섹션을 찾을 수 없습니다.';
const SECTION_AMBIGUOUS =
  '같은 제목의 H2 섹션이 여러 개입니다. sectionIndex를 지정하세요.';
const SECTION_HASH_MISMATCH =
  '대상 H2 섹션이 다른 변경으로 수정되었습니다. 문서를 다시 읽은 뒤 시도하세요.';
const STR_MATCH_ERROR =
  'oldStr이 정확히 한 번 일치해야 합니다. 문서를 다시 읽고 범위를 좁혀주세요.';
const REVERT_CONFLICT =
  '해당 구간이 이후에 수정되어 자동으로 되돌릴 수 없습니다.';
const SECTION_JOINER = '\n\n';

function sectionHash(body: string): string {
  return sha256Hex(body);
}

function findTargetSection(
  sections: readonly MarkdownSection[],
  title: string,
  sectionIndex?: number,
): { index: number; section: MarkdownSection } {
  const matches = sections
    .map((section, index) => ({ index, section }))
    .filter(({ section }) => section.heading && section.title === title);
  if (matches.length === 0) {
    throw notFoundError(SECTION_NOT_FOUND);
  }
  if (sectionIndex !== undefined) {
    const exact = matches.find(({ index }) => index === sectionIndex);
    if (!exact) {
      throw notFoundError(SECTION_NOT_FOUND);
    }
    return exact;
  }
  if (matches.length > 1) {
    throw new AppError(
      ErrorCode.DocumentRevConflict,
      HttpStatus.CONFLICT,
      SECTION_AMBIGUOUS,
    );
  }
  return matches[0]!;
}

function assertSectionHash(section: MarkdownSection, expected?: string): void {
  if (expected !== undefined && sectionHash(section.body) !== expected) {
    throw new AppError(
      ErrorCode.DocumentRevConflict,
      HttpStatus.CONFLICT,
      SECTION_HASH_MISMATCH,
      { current: { sectionHash: sectionHash(section.body) } },
    );
  }
}

function joinSections(bodies: readonly string[]): string {
  const trimmed = bodies.map((b) => b.trimEnd()).filter((b) => b !== '');
  return trimmed.length === 0 ? '' : `${trimmed.join(SECTION_JOINER)}\n`;
}

function replaceSingle(
  haystack: string,
  needle: string,
  replacement: string,
  error: { code: ErrorCode; message: string },
): string {
  if (needle === '') {
    throw new AppError(error.code, HttpStatus.CONFLICT, error.message);
  }
  const first = haystack.indexOf(needle);
  if (first === -1 || haystack.indexOf(needle, first + 1) !== -1) {
    throw new AppError(error.code, HttpStatus.CONFLICT, error.message);
  }
  return (
    haystack.slice(0, first) +
    replacement +
    haystack.slice(first + needle.length)
  );
}

function applyReplaceSection(
  sections: MarkdownSection[],
  op: MarkdownEditOp,
): MarkdownEditResult {
  const title = op.sectionTitle ?? '';
  const target = findTargetSection(sections, title, op.sectionIndex);
  assertSectionHash(target.section, op.expectedSectionHash);
  const bodyText = (op.content ?? '').trimEnd();
  const nextBody = bodyText === '' ? `## ${title}` : `## ${title}\n${bodyText}`;
  const updated = sections.map((s, i) =>
    i === target.index ? nextBody : s.body,
  );
  return {
    nextMarkdown: joinSections(updated),
    inverseOp: {
      kind: 'markdown_replace',
      before: target.section.body.trimEnd(),
      after: nextBody,
      sectionTitle: title,
    },
  };
}

function applyAppendSection(
  markdown: string,
  sections: MarkdownSection[],
  op: MarkdownEditOp,
): MarkdownEditResult {
  const title = op.sectionTitle ?? '';
  const content = (op.content ?? '').trimEnd();
  if (op.appendToExisting) {
    const target = findTargetSection(sections, title, op.sectionIndex);
    assertSectionHash(target.section, op.expectedSectionHash);
    const before = target.section.body.trimEnd();
    const after = content === '' ? before : `${before}\n${content}`;
    const updated = sections.map((s, i) =>
      i === target.index ? after : s.body,
    );
    return {
      nextMarkdown: joinSections(updated),
      inverseOp: {
        kind: 'markdown_replace',
        before,
        after,
        sectionTitle: title,
      },
    };
  }
  const appended = content === '' ? `## ${title}` : `## ${title}\n${content}`;
  const nextMarkdown = joinSections([...sections.map((s) => s.body), appended]);
  return {
    nextMarkdown,
    inverseOp: {
      kind: 'markdown_replace',
      before: markdown.trimEnd() === '' ? '' : '',
      after: appended,
      sectionTitle: title,
    },
  };
}

function applyDeleteSection(
  sections: MarkdownSection[],
  op: MarkdownEditOp,
): MarkdownEditResult {
  const title = op.sectionTitle ?? '';
  const target = findTargetSection(sections, title, op.sectionIndex);
  assertSectionHash(target.section, op.expectedSectionHash);
  const remaining = sections
    .filter((_, i) => i !== target.index)
    .map((s) => s.body);
  return {
    nextMarkdown: joinSections(remaining),
    inverseOp: {
      kind: 'markdown_replace',
      before: target.section.body.trimEnd(),
      after: '',
      sectionTitle: title,
    },
  };
}

function applyStrReplace(
  markdown: string,
  sections: MarkdownSection[],
  op: MarkdownEditOp,
): MarkdownEditResult {
  const oldStr = op.oldStr ?? '';
  const newStr = op.newStr ?? '';
  if (!op.sectionTitle) {
    const nextMarkdown = replaceSingle(markdown, oldStr, newStr, {
      code: ErrorCode.DocumentRevConflict,
      message: STR_MATCH_ERROR,
    });
    return {
      nextMarkdown,
      inverseOp: { kind: 'markdown_replace', before: oldStr, after: newStr },
    };
  }
  const target = findTargetSection(sections, op.sectionTitle, op.sectionIndex);
  assertSectionHash(target.section, op.expectedSectionHash);
  const nextBody = replaceSingle(target.section.body, oldStr, newStr, {
    code: ErrorCode.DocumentRevConflict,
    message: STR_MATCH_ERROR,
  });
  const updated = sections.map((s, i) =>
    i === target.index ? nextBody : s.body,
  );
  return {
    nextMarkdown: joinSections(updated),
    inverseOp: {
      kind: 'markdown_replace',
      before: oldStr,
      after: newStr,
      sectionTitle: op.sectionTitle,
    },
  };
}

/** H2 섹션 단위 교체 · 추가 · 삭제 · 단일 문자열 치환 + 역연산 생성 */
export function applyMarkdownEdit(
  markdown: string,
  op: MarkdownEditOp,
): MarkdownEditResult {
  const sections = markdownSections(markdown);
  switch (op.op) {
    case MarkdownEditOpKind.ReplaceSection:
      return applyReplaceSection(sections, op);
    case MarkdownEditOpKind.AppendSection:
      return applyAppendSection(markdown, sections, op);
    case MarkdownEditOpKind.DeleteSection:
      return applyDeleteSection(sections, op);
    case MarkdownEditOpKind.StrReplace:
      return applyStrReplace(markdown, sections, op);
  }
}

/** markdown_replace 역연산을 현재 문서에 적용해 이전 상태로 되돌린다 */
export function applyMarkdownInverse(
  markdown: string,
  op: Extract<DocumentInverseOp, { kind: 'markdown_replace' }>,
): string {
  if (op.after === '') {
    if (op.before === '' || markdown.includes(op.before)) {
      return markdown;
    }
    const existing = markdownSections(markdown).map((s) => s.body);
    return joinSections([...existing, op.before]);
  }
  if (op.sectionTitle) {
    const sections = markdownSections(markdown);
    const matching = sections.filter(
      (s) => s.heading && s.title === op.sectionTitle,
    );
    if (matching.length === 1) {
      const target = matching[0]!;
      if (op.before === '' && target.body.trimEnd() === op.after.trimEnd()) {
        const remaining = sections
          .filter((s) => s !== target)
          .map((s) => s.body);
        return joinSections(remaining);
      }
      const nextBody = replaceSingle(target.body, op.after, op.before, {
        code: ErrorCode.DocumentRevertConflict,
        message: REVERT_CONFLICT,
      });
      return joinSections(
        sections.map((s) => (s === target ? nextBody : s.body)),
      );
    }
  }
  const replaced = replaceSingle(markdown, op.after, op.before, {
    code: ErrorCode.DocumentRevertConflict,
    message: REVERT_CONFLICT,
  });
  return op.before === '' ? joinSections([replaced]) : replaced;
}

export { sectionHash as markdownSectionHash };
