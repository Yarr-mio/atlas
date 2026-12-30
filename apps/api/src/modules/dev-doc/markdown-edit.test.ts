import { markdownTextOf, selectMarkdown } from '@polaris/doc-model';
import { ErrorCode } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  pickEditableChild,
  replaceMarkdown,
} from '@/modules/dev-doc/dev-doc-agent-write-helpers.ts';
import {
  applyMarkdownEdit,
  applyMarkdownInverse,
  knownRange,
  locksTargetSection,
  type MarkdownEditOp,
  markdownSectionHash,
} from '@/modules/dev-doc/markdown-edit.ts';
import { summarizeSections } from '@/modules/dev-doc/markdown-section-lock.ts';

const SAMPLE = `## 개요
초기 개요입니다.

## 상세
세부 설계 A입니다.
`;

describe('markdown-edit', () => {
  it('replace_section과 역연산으로 섹션을 교체하고 원상 복구한다', () => {
    const { nextMarkdown, inverseOp } = applyMarkdownEdit(SAMPLE, {
      op: 'replace_section',
      sectionTitle: '개요',
      content: '수정된 개요입니다.',
    });
    expect(nextMarkdown).toContain('수정된 개요입니다.');
    expect(nextMarkdown).not.toContain('초기 개요입니다.');

    const reverted = applyMarkdownInverse(nextMarkdown, inverseOp);
    expect(reverted).toBe(SAMPLE);
  });

  it('expectedSectionHash가 다르면 document.rev_conflict로 차단한다', () => {
    expect(() =>
      applyMarkdownEdit(SAMPLE, {
        op: 'replace_section',
        sectionTitle: '개요',
        expectedSectionHash: markdownSectionHash('stale'),
        content: '덮어쓰기',
      }),
    ).toThrow(expect.objectContaining({ code: ErrorCode.DocumentRevConflict }));
  });

  it('목차의 sectionHash는 다른 절을 고친 뒤에도 그대로라 잠금에 쓸 수 있다 (#439)', () => {
    const loose =
      '## 개요\n초기 개요입니다.\n\n\n\n## 상세\n세부 설계 A입니다.';
    const [overview] = summarizeSections(loose);
    const { nextMarkdown } = applyMarkdownEdit(loose, {
      op: 'replace_section',
      sectionTitle: '상세',
      content: '사람이 고친 상세입니다.',
    });
    expect(summarizeSections(nextMarkdown)[0]).toEqual(overview);

    const edited = applyMarkdownEdit(nextMarkdown, {
      op: 'replace_section',
      sectionTitle: '개요',
      expectedSectionHash: overview?.sectionHash,
      content: 'AI가 고친 개요입니다.',
    });
    expect(edited.nextMarkdown).toContain('AI가 고친 개요입니다.');
    expect(edited.nextMarkdown).toContain('사람이 고친 상세입니다.');
  });

  it('수정 응답은 AI가 본문을 아는 절에만 sectionHash를 준다 (#439)', () => {
    const hashedTitles = (
      markdown: string,
      op: MarkdownEditOp,
      locked = false,
    ) => {
      const { change, nextMarkdown } = applyMarkdownEdit(markdown, op);
      return summarizeSections(nextMarkdown, knownRange(op, change, locked))
        .filter(({ sectionHash }) => sectionHash !== undefined)
        .map(({ title }) => title);
    };
    const whole = { op: 'replace_section', sectionTitle: '개요' } as const;
    const partial = {
      op: 'str_replace',
      sectionTitle: '개요',
      oldStr: '초기',
      newStr: '새',
    } as const;
    expect(hashedTitles(SAMPLE, whole)).toEqual(['개요']);
    expect(
      hashedTitles(SAMPLE, { ...whole, content: '본문\n\n## 추가\n새 절' }),
    ).toEqual(['개요', '추가']);
    expect(
      hashedTitles(SAMPLE, { op: 'append_section', sectionTitle: '결론' }),
    ).toEqual(['결론']);
    expect(hashedTitles(SAMPLE, partial)).toEqual([]);
    expect(hashedTitles(SAMPLE, partial, true)).toEqual(['개요']);
    expect(
      hashedTitles(
        SAMPLE,
        { op: 'delete_section', sectionTitle: '개요' },
        true,
      ),
    ).toEqual([]);
    expect(
      summarizeSections(`머리말\n\n${SAMPLE}`).map((s) => 'sectionHash' in s),
    ).toEqual([false, true, true]);
  });

  it('대상 절이 정해진 수정만 절 잠금으로 본다 (#439)', () => {
    const lock = { sectionTitle: '개요', expectedSectionHash: 'hash' };
    expect(locksTargetSection({ op: 'replace_section', ...lock })).toBe(true);
    expect(locksTargetSection({ op: 'delete_section', ...lock })).toBe(true);
    expect(locksTargetSection({ op: 'str_replace', ...lock })).toBe(true);
    expect(
      locksTargetSection({
        op: 'append_section',
        appendToExisting: true,
        ...lock,
      }),
    ).toBe(true);
    expect(locksTargetSection({ op: 'append_section', ...lock })).toBe(false);
    expect(
      locksTargetSection({ op: 'str_replace', expectedSectionHash: 'hash' }),
    ).toBe(false);
    expect(
      locksTargetSection({ op: 'replace_section', sectionTitle: '개요' }),
    ).toBe(false);
  });

  it('절 안의 글을 CRLF로 바꿔 적어도 바로 되돌릴 수 있다', () => {
    const markdown = '## A\n가\n';
    const { nextMarkdown, inverseOp } = applyMarkdownEdit(markdown, {
      op: 'str_replace',
      sectionTitle: 'A',
      oldStr: '가',
      newStr: '나\r\n다',
    });
    expect(nextMarkdown).toBe('## A\n나\n다\n');
    expect(applyMarkdownInverse(nextMarkdown, inverseOp)).toBe(markdown);
  });

  it('append_section · delete_section · str_replace와 역연산이 동작한다', () => {
    const appended = applyMarkdownEdit(SAMPLE, {
      op: 'append_section',
      sectionTitle: '결론',
      content: '마무리',
    });
    expect(appended.nextMarkdown).toContain('## 결론\n마무리');
    expect(
      applyMarkdownInverse(appended.nextMarkdown, appended.inverseOp),
    ).toBe(SAMPLE);

    const deleted = applyMarkdownEdit(SAMPLE, {
      op: 'delete_section',
      sectionTitle: '상세',
    });
    expect(deleted.nextMarkdown).not.toContain('## 상세');
    expect(applyMarkdownInverse(deleted.nextMarkdown, deleted.inverseOp)).toBe(
      SAMPLE,
    );

    const replaced = applyMarkdownEdit(SAMPLE, {
      op: 'str_replace',
      sectionTitle: '상세',
      oldStr: '세부 설계 A',
      newStr: '세부 설계 B',
    });
    expect(replaced.nextMarkdown).toContain('세부 설계 B입니다.');
    expect(
      applyMarkdownInverse(replaced.nextMarkdown, replaced.inverseOp),
    ).toBe(SAMPLE);
  });

  it('후속 수정으로 매칭이 깨지면 revert 시 document.revert_conflict를 던진다', () => {
    const { nextMarkdown, inverseOp } = applyMarkdownEdit(SAMPLE, {
      op: 'str_replace',
      sectionTitle: '상세',
      oldStr: '세부 설계 A',
      newStr: '세부 설계 B',
    });
    const modifiedAgain = nextMarkdown.replace(
      '세부 설계 B',
      '사람이 고친 설계',
    );
    expect(() => applyMarkdownInverse(modifiedAgain, inverseOp)).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentRevertConflict }),
    );
  });

  it('삭제 되돌리기는 다른 절 중복·문맥 손상에도 제자리에 복구하거나 충돌을 낸다 (#5)', () => {
    const doc = '## A\nDo not delete me.\n\n## B\nDo not touch.\n';
    const delWord = applyMarkdownEdit(doc, {
      op: 'str_replace',
      sectionTitle: 'A',
      oldStr: 'not ',
      newStr: '',
    });
    expect(delWord.nextMarkdown).toBe(
      '## A\nDo delete me.\n\n## B\nDo not touch.\n',
    );
    expect(applyMarkdownInverse(delWord.nextMarkdown, delWord.inverseOp)).toBe(
      doc,
    );

    const brokenContext = delWord.nextMarkdown.replace('Do delete', 'Edited');
    expect(() =>
      applyMarkdownInverse(brokenContext, delWord.inverseOp),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentRevertConflict }),
    );

    const delFirst = applyMarkdownEdit(doc, {
      op: 'delete_section',
      sectionTitle: 'A',
    });
    expect(delFirst.nextMarkdown).toBe('## B\nDo not touch.\n');
    expect(
      applyMarkdownInverse(delFirst.nextMarkdown, delFirst.inverseOp),
    ).toBe(doc);

    expect(() =>
      applyMarkdownInverse(delFirst.nextMarkdown, {
        kind: 'markdown_replace',
        before: '## A\n없는 문맥',
        after: '',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentRevertConflict }),
    );
  });

  it('replaceMarkdown은 바뀐 구간만 고쳐 다른 위치의 상대 커서를 유지한다 (#3)', () => {
    const ydoc = new Y.Doc();
    const text = markdownTextOf(ydoc);
    text.insert(0, '## A\nalpha\n\n## B\nbravo\n');
    const bravoStart = selectMarkdown(ydoc).indexOf('bravo');
    const startPos = Y.createRelativePositionFromTypeIndex(text, bravoStart);
    const endPos = Y.createRelativePositionFromTypeIndex(text, bravoStart + 5);

    replaceMarkdown(ydoc, '## A\nalpha!\n\n## B\nbravo\n');
    const absStart = Y.createAbsolutePositionFromRelativePosition(
      startPos,
      ydoc,
    );
    const absEnd = Y.createAbsolutePositionFromRelativePosition(endPos, ydoc);
    expect(absStart).not.toBeNull();
    expect(absEnd).not.toBeNull();
    expect(selectMarkdown(ydoc).slice(absStart!.index, absEnd!.index)).toBe(
      'bravo',
    );
  });

  it('기본 편집 variant는 read_dev_doc과 같게 agent를 우선한다 (#13)', () => {
    const docs = [
      { id: 'h', variant: 'human' as const },
      { id: 'a', variant: 'agent' as const },
    ];
    expect(pickEditableChild(docs).id).toBe('a');
    expect(pickEditableChild(docs, 'human').id).toBe('h');
  });
});
