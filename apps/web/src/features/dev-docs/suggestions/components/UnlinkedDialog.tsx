import type { LinkTarget } from '@polaris/schema';
import { targetKey } from '@/editors/links';
import { suggestionName } from '@/features/dev-docs/suggestions/lib/suggestion';
import { Button, Dialog } from '@/ui';

export interface UnlinkedDialogProps {
  title: string;
  items: readonly LinkTarget[];
  /** 서버가 준 이유 */
  reason: string;
  pending: boolean;
  onRetry: () => void;
  /** 연결은 그만두고 만든 문서로 간다. 창을 닫아도 같다 */
  onOpenDoc: () => void;
}

/** 문서는 만들어졌는데 잇지 못한 기획 항목이 남았을 때(D-17) */
export function UnlinkedDialog({
  title,
  items,
  reason,
  pending,
  onRetry,
  onOpenDoc,
}: UnlinkedDialogProps) {
  return (
    <Dialog
      open
      onClose={onOpenDoc}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onOpenDoc}>
            문서 열기
          </Button>
          <Button disabled={pending} onClick={onRetry}>
            다시 시도
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2 text-body-sm">
        <div role="alert" className="flex flex-col gap-1">
          <p className="text-text">
            문서는 만들었지만 기획 항목 {items.length}개를 연결하지 못했습니다.
          </p>
          <p className="text-text-danger">{reason}</p>
        </div>
        <ul aria-label="연결하지 못한 기획 항목" className="list-disc pl-5">
          {items.map((item) => (
            <li key={targetKey(item.documentId, item.itemKey)}>
              {suggestionName(item)}
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
