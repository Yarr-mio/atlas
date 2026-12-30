import { HttpStatus } from '@nestjs/common';
import { type DocumentInverseOp, ErrorCode } from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { markdownSectionHash } from '@/modules/dev-doc/markdown-section-lock.ts';
import {
  appendSection,
  applyChange,
  type MarkdownChange,
  type MarkdownSectionRange,
  markdownSectionRanges,
  removeRange,
  replaceBody,
  replaceContent,
  uniqueIndexOf,
} from '@/modules/dev-doc/markdown-section-range.ts';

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

interface SectionEdit {
  change: MarkdownChange;
  inverseOp: Extract<DocumentInverseOp, { kind: 'markdown_replace' }>;
}

export interface MarkdownEditResult extends SectionEdit {
  nextMarkdown: string;
}

const SECTION_NOT_FOUND = '대상 H2 섹션을 찾을 수 없습니다.';
const SECTION_AMBIGUOUS =
  '같은 제목의 H2 섹션이 여러 개입니다. sectionIndex를 지정하세요.';
const SECTION_HASH_MISMATCH =
  '대상 H2 섹션이 다른 변경으로 수정되었습니다. 문서를 다시 읽은 뒤 시도하세요.';
const STR_MATCH_ERROR =
  'oldStr이 정확히 한 번 일치해야 합니다. 문서를 다시 읽고 범위를 좁혀주세요.';
const DELETE_CONTEXT_CHARS = 32;

/** 이미 있는 절 하나를 고치는 수정인지. 새 절 추가와 절 없는 str_replace는 아니다 */
export function hasTargetSection(
  op: Pick<MarkdownEditOp, 'op' | 'sectionTitle' | 'appendToExisting'>,
): boolean {
  return (
    Boolean(op.sectionTitle) &&
    (op.op !== MarkdownEditOpKind.AppendSection || op.appendToExisting === true)
  );
}

/** 대상 절 해시로 잠그는 수정인지. 참이면 다른 절의 변경은 충돌로 보지 않는다(#439) */
export function locksTargetSection(op: MarkdownEditOp): boolean {
  return op.expectedSectionHash !== undefined && hasTargetSection(op);
}

/** 고친 뒤 AI가 본문을 온전히 아는 구간. 잠그지 않고 일부만 고친 절은 사람이 바꾼 내용이 섞였을 수 있어 빼 둔다 */
export function knownRange(
  op: MarkdownEditOp,
  change: MarkdownChange,
  locked: boolean,
): { start: number; end: number } {
  const wroteWhole =
    op.op === MarkdownEditOpKind.ReplaceSection ||
    (op.op === MarkdownEditOpKind.AppendSection && !op.appendToExisting);
  const { start, text } = change;
  return { start, end: locked || wroteWhole ? start + text.length : start };
}

function findTargetSection(
  sections: readonly MarkdownSectionRange[],
  title: string,
  sectionIndex?: number,
): { index: number; section: MarkdownSectionRange } {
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

/** 지금 해시를 알려 주면 다시 읽지 않고 그대로 보내 읽지 않은 변경을 덮는다. 바뀌었다고만 알린다(#457) */
function assertSectionHash(
  section: MarkdownSectionRange,
  expected?: string,
): void {
  if (
    expected !== undefined &&
    expected !== markdownSectionHash(section.body)
  ) {
    throw new AppError(
      ErrorCode.DocumentRevConflict,
      HttpStatus.CONFLICT,
      SECTION_HASH_MISMATCH,
    );
  }
}

function lockedTarget(
  sections: readonly MarkdownSectionRange[],
  op: MarkdownEditOp,
) {
  const target = findTargetSection(
    sections,
    op.sectionTitle ?? '',
    op.sectionIndex,
  );
  assertSectionHash(target.section, op.expectedSectionHash);
  return target;
}

/** 절을 읽는 쪽이 줄을 LF로 이어 비교한다. CRLF로 저장하면 바로 되돌려도 바뀐 글로 본다 */
const withLf = (text: string): string => text.replaceAll('\r\n', '\n');

const contentOf = ({ content = '' }: MarkdownEditOp): string =>
  withLf(content).trimEnd();

function sectionBody(op: MarkdownEditOp): string {
  const content = contentOf(op);
  const heading = `## ${op.sectionTitle ?? ''}`;
  return content === '' ? heading : `${heading}\n${content}`;
}

function replaceSection(
  markdown: string,
  sections: readonly MarkdownSectionRange[],
  op: MarkdownEditOp,
): SectionEdit {
  const { section } = lockedTarget(sections, op);
  const after = sectionBody(op);
  return {
    change: replaceContent(markdown, section, after),
    inverseOp: {
      kind: 'markdown_replace',
      before: section.body.trimEnd(),
      after,
      sectionTitle: op.sectionTitle,
    },
  };
}

function appendToSection(
  markdown: string,
  sections: readonly MarkdownSectionRange[],
  op: MarkdownEditOp,
): SectionEdit {
  if (!op.appendToExisting) {
    const after = sectionBody(op);
    return {
      change: appendSection(markdown, after),
      inverseOp: {
        kind: 'markdown_replace',
        before: '',
        after,
        sectionTitle: op.sectionTitle,
      },
    };
  }
  const { section } = lockedTarget(sections, op);
  const content = contentOf(op);
  const before = section.body.trimEnd();
  const after = content === '' ? before : `${before}\n${content}`;
  return {
    change: replaceContent(markdown, section, after),
    inverseOp: {
      kind: 'markdown_replace',
      before,
      after,
      sectionTitle: op.sectionTitle,
    },
  };
}

function deleteSection(
  markdown: string,
  sections: readonly MarkdownSectionRange[],
  op: MarkdownEditOp,
): SectionEdit {
  const { index, section } = lockedTarget(sections, op);
  return {
    change: removeRange(markdown, section.start, section.end),
    inverseOp: {
      kind: 'markdown_replace',
      before: section.body.trimEnd(),
      after: '',
      sectionTitle: op.sectionTitle,
      sectionIndex: index,
      contextBefore: sections[index - 1]?.body.trimEnd() ?? '',
      contextAfter: sections[index + 1]?.body.trimEnd() ?? '',
    },
  };
}

function replaceSingle(
  haystack: string,
  oldStr: string,
  newStr: string,
): { change: MarkdownChange; context: Partial<SectionEdit['inverseOp']> } {
  const start = uniqueIndexOf(haystack, oldStr);
  if (start === null) {
    throw new AppError(
      ErrorCode.DocumentRevConflict,
      HttpStatus.CONFLICT,
      STR_MATCH_ERROR,
    );
  }
  const end = start + oldStr.length;
  const context =
    newStr === ''
      ? {
          contextBefore: haystack.slice(
            Math.max(0, start - DELETE_CONTEXT_CHARS),
            start,
          ),
          contextAfter: haystack.slice(end, end + DELETE_CONTEXT_CHARS),
        }
      : {};
  return { change: { start, end, text: newStr }, context };
}

function replaceString(
  markdown: string,
  sections: readonly MarkdownSectionRange[],
  op: MarkdownEditOp,
): SectionEdit {
  const before = op.oldStr ?? '';
  const after = op.newStr ?? '';
  if (!op.sectionTitle) {
    const { change, context } = replaceSingle(markdown, before, after);
    return {
      change,
      inverseOp: { kind: 'markdown_replace', before, after, ...context },
    };
  }
  const { section } = lockedTarget(sections, op);
  const sectionAfter = withLf(after);
  const { change, context } = replaceSingle(section.body, before, sectionAfter);
  return {
    change: replaceBody(section, applyChange(section.body, change)),
    inverseOp: {
      kind: 'markdown_replace',
      before,
      after: sectionAfter,
      sectionTitle: op.sectionTitle,
      ...context,
    },
  };
}

function editSection(markdown: string, op: MarkdownEditOp): SectionEdit {
  const sections = markdownSectionRanges(markdown);
  switch (op.op) {
    case MarkdownEditOpKind.ReplaceSection:
      return replaceSection(markdown, sections, op);
    case MarkdownEditOpKind.AppendSection:
      return appendToSection(markdown, sections, op);
    case MarkdownEditOpKind.DeleteSection:
      return deleteSection(markdown, sections, op);
    case MarkdownEditOpKind.StrReplace:
      return replaceString(markdown, sections, op);
  }
}

/** H2 섹션 단위 교체 · 추가 · 삭제 · 단일 문자열 치환 + 역연산 생성. change 밖의 글자는 그대로다 */
export function applyMarkdownEdit(
  markdown: string,
  op: MarkdownEditOp,
): MarkdownEditResult {
  const edited = editSection(markdown, op);
  return { ...edited, nextMarkdown: applyChange(markdown, edited.change) };
}

export { applyMarkdownInverse } from '@/modules/dev-doc/markdown-inverse.ts';
export { markdownSectionHash };
