import { deleteIaNode } from '@polaris/doc-model';
import { useIaEditor } from '@/editors/ia/hooks/ia-editor-context';
import { Button, Dialog } from '@/ui';

export interface IaDeleteDialogProps {
  /** 지우려는 항목. null이면 닫혀 있다 */
  nodeId: string | null;
  onClose: () => void;
  onDeleted: () => void;
}

/** `항목 삭제` 확인(IA-7). 하위는 한 단계 위로, 걸린 이동 연결은 함께 지운다 */
export function IaDeleteDialog({
  nodeId,
  onClose,
  onDeleted,
}: IaDeleteDialogProps) {
  const { doc, undoOrigin, nodeById } = useIaEditor();
  const node = nodeId === null ? undefined : nodeById.get(nodeId);
  const confirm = () => {
    if (nodeId !== null && deleteIaNode(doc, nodeId, undoOrigin)) {
      onDeleted();
    }
    onClose();
  };
  return (
    <Dialog
      open={node !== undefined}
      onClose={onClose}
      size="small"
      title="항목 삭제"
      description={`‘${node?.title ?? ''}’ 항목과 여기에 연결된 화살표를 삭제합니다. 하위 항목은 한 단계 위로 이동합니다.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button variant="danger" onClick={confirm}>
            삭제
          </Button>
        </>
      }
    />
  );
}
