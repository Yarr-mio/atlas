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
  markdownSectionHash,
} from '@/modules/dev-doc/markdown-edit.ts';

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
