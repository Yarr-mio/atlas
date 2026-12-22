import { PanelRightOpen } from 'lucide-react';
import type { MouseEvent } from 'react';
import { cx, IconButton } from '@/ui';

const REVEAL =
  'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100';

export function QaTcOpenButton({
  label,
  rowId,
  revealed,
  onOpen,
}: {
  label: string;
  rowId: string;
  revealed: boolean;
  onOpen: () => void;
}) {
  const stop = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
  };
  return (
    <span className="flex w-7 shrink-0 items-center justify-center border-r border-border-subtle">
      <IconButton
        label={label}
        title="상세 보기"
        variant="ghost"
        size="sm"
        icon={<PanelRightOpen aria-hidden />}
        data-qa-tc-open={rowId}
        className={cx(revealed ? 'opacity-100' : REVEAL)}
        onMouseDown={stop}
        onClick={(event) => {
          stop(event);
          onOpen();
        }}
      />
    </span>
  );
}
