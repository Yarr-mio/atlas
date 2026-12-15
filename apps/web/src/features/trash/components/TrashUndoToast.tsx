import type { TrashItem } from '@polaris/schema';
import { KIND_OBJECT } from '@/features/trash/lib/format';
import { Toast } from '@/ui';

export interface TrashUndoToastProps {
  moved: TrashItem | undefined;
  onUndo: () => void;
}

/** I03 "문서를 휴지통으로 옮겼습니다 · 되돌리기". 화면 아래 가운데 */
export function TrashUndoToast({ moved, onUndo }: TrashUndoToastProps) {
  if (!moved) {
    return null;
  }
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
      <Toast action={{ label: '되돌리기', onAction: onUndo }}>
        {KIND_OBJECT[moved.kind]} 휴지통으로 옮겼습니다
      </Toast>
    </div>
  );
}
