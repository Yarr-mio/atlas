import { Button, Dialog } from '@/ui';

export interface DeleteRowsConfirm {
  asking: boolean;
  /** 끊길 연결 수. 확인하지 못했으면 null */
  linkCount: number | null;
  cancel: () => void;
  confirm: () => void;
}

const AFTER_DELETE =
  '지운 뒤 연결은 "삭제된 항목"으로 남고 ⌘Z로 되살릴 수 있습니다.';

const descriptionOf = (linkCount: number | null) =>
  linkCount === null
    ? `연결 수를 확인하지 못했습니다. 다른 항목과 이어져 있을 수 있습니다. ${AFTER_DELETE}`
    : `연결 ${linkCount}개가 끊깁니다. ${AFTER_DELETE}`;

/** 연결된 정책 행 삭제 확인(POL-13 · PE-11): "연결 n개가 끊깁니다." 연결 수를 모르면 그렇게 알린다 */
export function DeleteRowsDialog({ confirm }: { confirm: DeleteRowsConfirm }) {
  const { asking, linkCount, cancel: onClose, confirm: onConfirm } = confirm;
  return (
    <Dialog
      open={asking}
      onClose={onClose}
      size="small"
      title="정책 행 삭제"
      description={descriptionOf(linkCount)}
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
