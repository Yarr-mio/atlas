import { COMMENT_TARGET_LABEL_MAX } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { textTargetLabel } from '@/features/comments/lib/text-target-label';

describe('개발 문서 댓글 대상 이름', () => {
  it('문서 이름 · 가까운 H2, H2가 없으면 문서 이름, 저장 칸 길이로 자른다', () => {
    expect(textTargetLabel('erd-design', '현재 상태')).toBe(
      'erd-design · 현재 상태',
    );
    expect(textTargetLabel('erd-design', null)).toBe('erd-design');
    expect(
      textTargetLabel('가'.repeat(COMMENT_TARGET_LABEL_MAX), '절'),
    ).toHaveLength(COMMENT_TARGET_LABEL_MAX);
  });
});
