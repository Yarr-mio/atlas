import { HttpStatus } from '@nestjs/common';
import { markdownSections, type MarkdownSection } from '@polaris/doc-model';
import { type DocumentInverseOp, ErrorCode } from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { markdownSectionHash } from '@/modules/dev-doc/markdown-section-lock.ts';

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
const SECTION_JOINER = '\n\n';
const DELETE_CONTEXT_CHARS = 32;

/** 대상 절 해시로 잠그는 수정인지. 참이면 다른 절의 변경은 충돌로 보지 않는다(#439) */
export function locksTargetSection(op: MarkdownEditOp): boolean {
  if (op.expectedSectionHash === undefined || !op.sectionTitle) {
    return false;
  }
  return (
    op.op !== MarkdownEditOpKind.AppendSection || op.appendToExisting === true
  );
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
  const current = markdownSectionHash(section.body);
  if (expected !== undefined && current !== expected) {
    throw new AppError(
      ErrorCode.DocumentRevConflict,
      HttpStatus.CONFLICT,
      SECTION_HASH_MISMATCH,
      { current: { sectionHash: current } },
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
  const contextBefore =
    target.index > 0 ? sections[target.index - 1]!.body.trimEnd() : '';
  const contextAfter =
    target.index + 1 < sections.length
      ? sections[target.index + 1]!.body.trimEnd()
      : '';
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
      sectionIndex: target.index,
      contextBefore,
      contextAfter,
    },
  };
}

function deletionContext(
  haystack: string,
  needle: string,
): { contextBefore: string; contextAfter: string } {
  const idx = haystack.indexOf(needle);
  const beforeStart = Math.max(0, idx - DELETE_CONTEXT_CHARS);
  return {
    contextBefore: haystack.slice(beforeStart, idx),
    contextAfter: haystack.slice(
      idx + needle.length,
      idx + needle.length + DELETE_CONTEXT_CHARS,
    ),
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
    const ctx = newStr === '' ? deletionContext(markdown, oldStr) : undefined;
    return {
      nextMarkdown,
      inverseOp: {
        kind: 'markdown_replace',
        before: oldStr,
        after: newStr,
        ...ctx,
      },
    };
  }
  const target = findTargetSection(sections, op.sectionTitle, op.sectionIndex);
  assertSectionHash(target.section, op.expectedSectionHash);
  const nextBody = replaceSingle(target.section.body, oldStr, newStr, {
    code: ErrorCode.DocumentRevConflict,
    message: STR_MATCH_ERROR,
  });
  const ctx =
    newStr === '' ? deletionContext(target.section.body, oldStr) : undefined;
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
      ...ctx,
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

export { applyMarkdownInverse } from '@/modules/dev-doc/markdown-inverse.ts';
export { markdownSectionHash };
