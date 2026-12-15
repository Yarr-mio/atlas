export {
  SelectionLayer,
  type SelectionLayerProps,
} from '@/editors/design-canvas/selection/components/SelectionLayer';
export { useSelectionTool } from '@/editors/design-canvas/selection/hooks/use-selection-tool';
export { useCommitPreview } from '@/editors/design-canvas/selection/hooks/use-commit-preview';
export { FRAME_LABEL_ATTRIBUTE } from '@/editors/design-canvas/selection/hooks/use-selection-gesture';
export {
  absoluteBoxes,
  type Box,
  parentOrigin,
  topSelected,
  unionBox,
} from '@/editors/design-canvas/selection/lib/geometry';
export {
  applyPreview,
  type NodePatch,
  NO_PREVIEW,
  type Preview,
  rounded,
} from '@/editors/design-canvas/selection/lib/preview';
export { movePreview } from '@/editors/design-canvas/selection/lib/move';
export {
  type Reparent,
  reparentsAfterMove,
} from '@/editors/design-canvas/selection/lib/reparent';
export { selectableOf } from '@/editors/design-canvas/selection/lib/pick';
