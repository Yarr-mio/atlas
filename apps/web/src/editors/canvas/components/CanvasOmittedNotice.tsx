import { useOmittedNotice } from '@/editors/canvas/hooks/use-omitted-notice';
import { CAPTURE_SKIP_CLASS } from '@/editors/canvas/lib/capture-filter';
import { cx, Toast } from '@/ui';

const OMITTED_TEXT =
  '화면을 축소해 내용을 생략했습니다. 확대하면 다시 보입니다';

/** 축소해서 노드 내용이 생략됐다는 안내. 위 막대와 겹치지 않게 그 아래에 두고, 닫기 말고는 누르기를 통과시킨다 */
export function CanvasOmittedNotice({ hasNodes }: { hasNodes: boolean }) {
  const { open, dismiss } = useOmittedNotice(hasNodes);
  return open ? (
    <div
      className={cx(
        CAPTURE_SKIP_CLASS,
        'pointer-events-none absolute inset-x-4 top-18 z-canvas-overlay flex justify-center',
      )}
    >
      <Toast
        tone="info"
        className="break-keep [&_button]:pointer-events-auto"
        onDismiss={dismiss}
      >
        {OMITTED_TEXT}
      </Toast>
    </div>
  ) : null;
}
