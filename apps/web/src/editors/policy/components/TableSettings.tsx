import type { PolicyTableView } from '@polaris/doc-model';
import { type KeyboardEvent, useState } from 'react';
import { TonePicker } from '@/editors/policy/components/TonePicker';
import type { TableCommands } from '@/editors/policy/hooks/use-table-commands';
import { Button, Input } from '@/ui';

const ENTER = 'Enter';

export interface TableSettingsProps {
  table: PolicyTableView;
  commands: TableCommands;
  onDelete: () => void;
}

/** 표 설정(POL-5): 표 이름 · 글자색 · 배경색 · 머리글 테마 · 표 삭제 */
export function TableSettings({
  table,
  commands,
  onDelete,
}: TableSettingsProps) {
  const [title, setTitle] = useState(table.title);
  const commitTitle = () => {
    if (title !== table.title) {
      commands.updateTable({ title });
    }
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === ENTER && !event.nativeEvent.isComposing) {
      commitTitle();
    }
  };

  return (
    <div className="flex w-64 flex-col gap-3 p-2">
      <Input
        label="표 이름"
        value={title}
        onChange={(event) => setTitle(event.currentTarget.value)}
        onBlur={commitTitle}
        onKeyDown={handleKeyDown}
      />
      <TonePicker
        label="글자색"
        value={table.textTone}
        onChange={(textTone) => commands.updateTable({ textTone })}
      />
      <TonePicker
        label="배경색"
        value={table.fillTone}
        onChange={(fillTone) => commands.updateTable({ fillTone })}
      />
      <TonePicker
        label="머리글 테마"
        value={table.headerTone}
        onChange={(headerTone) => commands.updateTable({ headerTone })}
      />
      <Button variant="danger" onClick={onDelete}>
        표 삭제
      </Button>
    </div>
  );
}
