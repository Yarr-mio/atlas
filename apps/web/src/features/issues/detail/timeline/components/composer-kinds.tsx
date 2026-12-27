import { CommentKindInput } from '@/features/issues/detail/timeline/components/CommentKindInput';
import type { ComposerKind } from '@/features/issues/detail/timeline/lib/composer-kind';

/**
 * 입력칸 종류 목록(순서 = 고르기 상자 순서, 첫 종류가 기본값). W13-02는 댓글만 채우고(COMMENT_COMPOSER_KIND),
 * W13-03이 진행 기록 종류를 이 배열에 더한다
 */
export function composerKinds(...kinds: readonly ComposerKind[]) {
  return kinds;
}

/** 입력칸 `댓글` 종류(W13-02). 저장은 이슈 댓글 */
export const COMMENT_COMPOSER_KIND: ComposerKind = {
  id: 'comment',
  label: '댓글',
  Input: CommentKindInput,
  pickerSize: 'sm',
};
