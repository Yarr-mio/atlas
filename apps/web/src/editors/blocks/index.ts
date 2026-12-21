export { BlockEditor } from '@/editors/blocks/components/BlockEditor';
export type { BlockEditorProps } from '@/editors/blocks/components/BlockEditor';
export {
  BlockId,
  blockMenuItems,
  replaceParagraph,
} from '@/editors/blocks/lib/block-menu';
export type { BlockMenuItem } from '@/editors/blocks/lib/block-menu';
export {
  BLOCK_GROUP,
  blockSchema,
  createBlockSchema,
  isEmptyParagraph,
} from '@/editors/blocks/lib/block-schema';
export { emptyDocHint } from '@/editors/blocks/lib/block-hint';
export type { HintSpot, HintsOf } from '@/editors/blocks/lib/block-hint';
export type {
  BlockEditorSetup,
  BlockViewProps,
} from '@/editors/blocks/lib/create-block-view';
export { routeEditorWrites } from '@/editors/blocks/lib/editor-origin';
export {
  boxWithinEditor,
  caretBox,
} from '@/editors/blocks/lib/overlay-position';
export type { OverlayBox } from '@/editors/blocks/lib/overlay-position';
export {
  BlockCommentsProvider,
  useBlockComments,
} from '@/editors/blocks/hooks/block-comments';
export type {
  BlockCommentMark,
  BlockCommentSpot,
  BlockCommentsValue,
  RowCommentMark,
} from '@/editors/blocks/hooks/block-comments';
export {
  ADD_COMMENT_LABEL,
  commentCountLabel,
} from '@/editors/blocks/components/BlockCommentMargin';
