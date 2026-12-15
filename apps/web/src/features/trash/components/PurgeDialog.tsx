import type { TrashItem } from '@polaris/schema';
import { KindIcon } from '@/features/trash/components/KindIcon';
import { Button, Dialog } from '@/ui';

export interface PurgeDialogProps {
  /** 지울 항목. 없으면 닫혀 있다 */
  item: TrashItem | undefined;
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: (item: TrashItem) => void;
}

/** H05 영구 삭제 확인 */
export function PurgeDialog({
  item,
  busy,
  error,
  onCancel,
  onConfirm,
}: PurgeDialogProps) {
  return (
    <Dialog
      open={item !== undefined}
      onClose={onCancel}
      title="영구 삭제할까요?"
      size="small"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
          <Button
            variant="danger"
            disabled={busy || !item}
            onClick={() => item && onConfirm(item)}
          >
            영구 삭제
          </Button>
        </>
      }
    >
      {item && (
        <p className="flex items-center gap-2 rounded-control bg-surface-subtle px-3 py-2.5 text-body-sm text-text [&_svg]:size-4 [&_svg]:text-icon">
          <KindIcon kind={item.kind} />
          {item.label}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-body-sm text-text-danger">
          {error}
        </p>
      )}
    </Dialog>
  );
}
