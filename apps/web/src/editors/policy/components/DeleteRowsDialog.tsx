import { Button, Dialog } from '@/ui';

export interface DeleteRowsConfirm {
  /** 끊길 연결 수. null이면 닫힘 */
  linkCount: number | null;
  cancel: () => void;
  confirm: () => void;
}

/** 연결된 정책 행 삭제 확인(POL-13 · PE-11): "연결 n개가 끊깁니다." */
export function DeleteRowsDialog({ confirm }: { confirm: DeleteRowsConfirm }) {
  const { linkCount, cancel: onClose, confirm: onConfirm } = confirm;
  return (
    <Dialog
      open={linkCount !== null}
      onClose={onClose}
      size="small"
      title="정책 행 삭제"
      description={`연결 ${linkCount ?? 0}개가 끊깁니다. 지운 뒤 연결은 "삭제된 항목"으로 남고 ⌘Z로 되살릴 수 있습니다.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            삭제
          </Button>
        </>
      }
    />
  );
}
