import { ErrorCode } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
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
});
