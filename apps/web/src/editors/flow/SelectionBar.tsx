import { Panel } from '@xyflow/react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/ui';

/** 여러 개를 고르면 위 가운데(FL-10): "N개 단계 선택" · `선택 삭제` */
export function SelectionBar({
  count,
  onDelete,
}: {
  count: number;
  onDelete: () => void;
}) {
  return (
    <Panel position="top-center">
      <div
        role="status"
        className="flex items-center gap-2 rounded-card border border-border-subtle bg-surface py-1 pr-1 pl-3 text-body-sm text-text shadow-popover"
      >
        <span>{`${count}개 단계 선택`}</span>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Trash2 />}
          className="text-text-danger"
          onClick={onDelete}
        >
          선택 삭제
        </Button>
      </div>
    </Panel>
  );
}
