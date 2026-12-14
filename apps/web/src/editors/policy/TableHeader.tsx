import type { PolicyTableView } from '@polaris/doc-model';
import { Ellipsis } from 'lucide-react';
import { useState } from 'react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { DeleteTableDialog } from '@/editors/policy/DeleteTableDialog';
import { TableSettings } from '@/editors/policy/TableSettings';
import type { TableCommands } from '@/editors/policy/use-table-commands';
import { cx, IconButton, Popover } from '@/ui';

export interface TableHeaderProps {
  table: PolicyTableView;
  commands: TableCommands;
}

/** 표 머리: 제목(끌기 · 고른 뒤 방향키로 이동, POL-3) · `⋯` 표 설정(POL-5) */
export function TableHeader({ table, commands }: TableHeaderProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex items-center gap-1 border-b border-border-subtle py-1 pr-1">
      <div
        className={cx(
          CANVAS_DRAG_HANDLE_CLASS,
          'min-w-0 flex-1 cursor-grab truncate px-3 py-1 text-body-sm font-bold',
        )}
      >
        {table.title}
      </div>
      <Popover
        role="dialog"
        label="표 설정"
        trigger={(props) => (
          <IconButton
            {...props}
            variant="ghost"
            size="sm"
            label="표 설정"
            icon={<Ellipsis />}
          />
        )}
      >
        {(close) => (
          <TableSettings
            table={table}
            commands={commands}
            onDelete={() => {
              close();
              setConfirming(true);
            }}
          />
        )}
      </Popover>
      <DeleteTableDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          commands.deleteTable();
        }}
      />
    </div>
  );
}
