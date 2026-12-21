import type { ScreenNodeView } from '@polaris/doc-model';
import { useMemo, useState } from 'react';
import { useDescriptionsContext } from '@/editors/design-canvas/descriptions/hooks/descriptions-context';
import { DesignCanvasContext } from '@/editors/design-canvas/hooks/design-canvas-context';
import { screenTitle } from '@/editors/design-canvas/lib/node-title';
import { PreviewBar } from '@/editors/design-canvas/preview/components/PreviewBar';
import { PreviewInfo } from '@/editors/design-canvas/preview/components/PreviewInfo';
import { PreviewScreen } from '@/editors/design-canvas/preview/components/PreviewScreen';
import { usePreviewFlow } from '@/editors/design-canvas/preview/hooks/use-preview-flow';
import {
  TextEditingContext,
  type TextEditingValue,
} from '@/editors/design-canvas/tools';
import { useModalDialog } from '@/ui/useModalDialog';

/** 미리보기는 읽기 전용: 캔버스에서 고치던 텍스트도 글로 보이고 더블클릭해도 고치지 않는다 */
const READ_ONLY_TEXT: TextEditingValue = {
  editingId: null,
  edit: () => undefined,
};

export interface FlowPreviewProps {
  open: boolean;
  nodes: readonly ScreenNodeView[];
  onClose: () => void;
}

/** 열 때마다 시작 화면부터: 미리보기 상태를 담는 안쪽 */
function PreviewBody({ nodes, onClose }: Omit<FlowPreviewProps, 'open'>) {
  const flow = usePreviewFlow(nodes);
  const { descriptions } = useDescriptionsContext();
  const byId = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );
  const { current, start } = flow;
  const [commenting, setCommenting] = useState(false);
  return (
    <DesignCanvasContext value={byId}>
      <TextEditingContext value={READ_ONLY_TEXT}>
        <PreviewBar
          screenName={current ? screenTitle(current) : ''}
          canGoBack={flow.canGoBack}
          onBack={flow.back}
          onRestart={flow.restart}
          onClose={onClose}
          commenting={commenting}
          onComment={() => setCommenting((on) => !on)}
        />
        {current && (
          <PreviewScreen
            nodes={nodes}
            frame={current}
            descriptions={descriptions}
            onClick={flow.follow}
            commenting={commenting}
            onCommentPicked={() => setCommenting(false)}
          />
        )}
        {start && (
          <PreviewInfo startName={screenTitle(start)} step={flow.step} />
        )}
      </TextEditingContext>
    </DesignCanvasContext>
  );
}

/**
 * 화면 흐름 미리보기(PV-1~4 · C18): 사이드바 · 상단 바까지 덮는 어두운 전체 화면 창. 시작 화면부터 클릭 동작을
 * 따라 넘겨 본다. 편집은 하지 않고, 창이 열린 동안 편집기 단축키는 쉰다. Esc · 닫기로 닫는다
 */
export function FlowPreview({ open, nodes, onClose }: FlowPreviewProps) {
  const ref = useModalDialog(open);
  return (
    <dialog
      ref={ref}
      aria-label="화면 흐름 미리보기"
      onClose={onClose}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none flex-col bg-surface-inverse p-0 text-text-inverse open:flex"
    >
      {open && <PreviewBody nodes={nodes} onClose={onClose} />}
    </dialog>
  );
}
