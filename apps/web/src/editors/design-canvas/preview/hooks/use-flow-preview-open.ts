import { previewStartFrame, type ScreenNodeView } from '@polaris/doc-model';
import { useState } from 'react';
import type { FlowPreviewProps } from '@/editors/design-canvas/preview/components/FlowPreview';
import type { PreviewButtonProps } from '@/editors/design-canvas/preview/components/PreviewButton';

export interface FlowPreviewOpen {
  /** 위 막대 `▶ 미리보기` 단추: 카드 프레임이 없으면 꺼진다(CV-E) */
  readonly button: PreviewButtonProps;
  /** 미리보기 창 열림 · 닫기 */
  readonly dialog: Pick<FlowPreviewProps, 'open' | 'onClose'>;
}

/** 미리보기 창을 여닫는 상태(PV-1): 단추로 열고 닫기 · Esc로 닫는다 */
export function useFlowPreviewOpen(
  nodes: readonly ScreenNodeView[],
): FlowPreviewOpen {
  const [open, setOpen] = useState(false);
  return {
    button: {
      disabled: previewStartFrame(nodes) === null,
      onClick: () => setOpen(true),
    },
    dialog: { open, onClose: () => setOpen(false) },
  };
}
