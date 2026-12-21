export {
  MarkdownCommentsProvider,
  type MarkdownCommentsValue,
  type TextCommentMark,
  type TextSelection,
  useMarkdownComments,
} from '@/editors/markdown/comments/hooks/markdown-comments';
export {
  encodeTextRange,
  isTextRangeRemoved,
  movedTextRange,
  resolveTextRange,
  type TextRangeRef,
  type TextSpan,
} from '@/editors/markdown/comments/lib/text-range';
