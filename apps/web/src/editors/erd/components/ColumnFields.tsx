import { deleteFixedItem, moveFixedItem } from '@polaris/doc-model';
import { ArrowDown, ArrowUp, Ellipsis, Trash2 } from 'lucide-react';
import { DraftField } from '@/editors/erd/components/DraftField';
import { useErdEditor } from '@/editors/erd/hooks/erd-editor-context';
import { MoveStep, stepAfter } from '@/editors/erd/lib/column-order';
import { type ColumnPatch, editColumn } from '@/editors/erd/lib/edit-column';
import type { ErdCard, ErdCardColumn } from '@/editors/erd/lib/erd-model';
import { IconButton, Menu, MenuItem } from '@/ui';
import { Checkbox } from '@/ui/Choice';

const FLAGS = [
  { key: 'pk', label: 'PK' },
  { key: 'nullable', label: 'NULL' },
  { key: 'unique', label: 'UNIQUE' },
] as const;

export interface ColumnFieldsProps {
  card: ErdCard;
  column: ErdCardColumn;
}

function ColumnMenu({ card, column }: ColumnFieldsProps) {
  const { doc, undoOrigin } = useErdEditor();
  const move = (step: MoveStep) => {
    const after = stepAfter(card.columns, column.id, step);
    if (after !== undefined) {
      moveFixedItem(doc, column.id, { after }, undoOrigin);
    }
  };
  const label = `${column.name} 컬럼 메뉴`;
  return (
    <Menu
      label={label}
      trigger={(props) => (
        <IconButton
          {...props}
          variant="ghost"
          size="sm"
          label={label}
          icon={<Ellipsis />}
        />
      )}
    >
      <MenuItem icon={<ArrowUp />} onSelect={() => move(MoveStep.Up)}>
        위로
      </MenuItem>
      <MenuItem icon={<ArrowDown />} onSelect={() => move(MoveStep.Down)}>
        아래로
      </MenuItem>
      <MenuItem
        icon={<Trash2 />}
        tone="danger"
        onSelect={() => deleteFixedItem(doc, column.id, undoOrigin)}
      >
        컬럼 삭제
      </MenuItem>
    </Menu>
  );
}

/** 패널 컬럼 표의 한 칸: 이름 · 타입 / PK · NULL · UNIQUE / 기본값 · 주석. 캔버스 카드와 같은 데이터를 고친다 */
export function ColumnFields({ card, column }: ColumnFieldsProps) {
  const { doc, undoOrigin } = useErdEditor();
  const update = (patch: ColumnPatch) =>
    editColumn(doc, column.id, patch, undoOrigin);
  return (
    <li
      aria-label={column.name}
      className="flex flex-col gap-1.5 border-t border-border-subtle py-3 first:border-t-0"
    >
      <div className="grid grid-cols-2 gap-2">
        <DraftField
          compact
          label="컬럼 이름"
          value={column.name}
          commit={(name) => update({ name })}
        />
        <DraftField
          compact
          label="타입"
          value={column.dataType}
          commit={(dataType) => update({ dataType })}
        />
      </div>
      <div className="flex items-center">
        {FLAGS.map(({ key, label }) => (
          <Checkbox
            key={key}
            checked={column[key]}
            onChange={(event) => update({ [key]: event.target.checked })}
          >
            {label}
          </Checkbox>
        ))}
        <span className="ml-auto">
          <ColumnMenu card={card} column={column} />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <DraftField
          compact
          label="기본값"
          placeholder="기본값"
          value={column.defaultValue ?? ''}
          commit={(text) => update({ defaultValue: text.trim() || null })}
        />
        <DraftField
          compact
          label="주석"
          placeholder="주석"
          value={column.comment}
          commit={(comment) => update({ comment })}
        />
      </div>
    </li>
  );
}
