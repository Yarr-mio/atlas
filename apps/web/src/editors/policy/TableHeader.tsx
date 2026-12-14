import type { PolicyTableView } from '@polaris/doc-model';
import { PolicyRelationKind } from '@polaris/schema';
import { Ellipsis } from 'lucide-react';
import { useState } from 'react';
import {
  CANVAS_DRAG_HANDLE_CLASS,
  CanvasHandle,
  CanvasHandleSide,
} from '@/editors/canvas';
import { DeleteTableDialog } from '@/editors/policy/DeleteTableDialog';
import { RelationPickButton } from '@/editors/policy/relations/RelationPickButton';
import { TableSettings } from '@/editors/policy/TableSettings';
import type { TableCommands } from '@/editors/policy/use-table-commands';
import { cx, IconButton, Popover } from '@/ui';

export interface TableHeaderProps {
  table: PolicyTableView;
  commands: TableCommands;
}

/**
 * 표 머리: 제목(끌기 · 고른 뒤 방향키로 이동, POL-3) · `⋯` 표 설정(POL-5) ·
 * 표 관계 연결점(○, 연결점 id = 표 id, POL-7)
 */
export function TableHeader({ table, commands }: TableHeaderProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="relative flex items-center gap-1 border-b border-border-subtle py-1 pr-1">
      <RelationPickButton
        target={{ kind: PolicyRelationKind.enum.table, id: table.id }}
        label={`${table.title} 표 머리`}
      />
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
      <CanvasHandle
        id={table.id}
        side={CanvasHandleSide.Right}
        label={`${table.title} 표 연결점`}
      />
    </div>
  );
}
