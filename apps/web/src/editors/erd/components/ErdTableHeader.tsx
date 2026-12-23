import { deleteFixedItem, updateErdTable } from '@polaris/doc-model';
import { ErdItemType } from '@polaris/schema';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { InlineInput } from '@/editors/erd/components/InlineInput';
import {
  EditField,
  type ErdEditorValue,
} from '@/editors/erd/hooks/erd-editor-context';
import { editMessage } from '@/editors/erd/lib/edit-message';
import type { ErdCard } from '@/editors/erd/lib/erd-model';
import { cx, IconButton, Menu, MenuItem } from '@/ui';

export interface ErdTableHeaderProps extends Pick<
  ErdEditorValue,
  'doc' | 'undoOrigin' | 'editing' | 'edit'
> {
  card: ErdCard;
}

/** 테이블 카드 머리: 이름(끌어서 옮기기 · 더블클릭해 고치기) · `⋯` */
export function ErdTableHeader({
  doc,
  undoOrigin,
  editing,
  edit,
  card,
}: ErdTableHeaderProps) {
  const rename = () => edit({ id: card.id, field: EditField.Name });
  return (
    <div className="flex h-11 items-center gap-1 pr-2">
      <div
        onDoubleClick={rename}
        className={cx(
          CANVAS_DRAG_HANDLE_CLASS,
          'min-w-0 flex-1 px-4 py-2 text-body font-bold',
          card.duplicate && 'text-text-danger',
        )}
      >
        {editing?.id === card.id ? (
          <InlineInput
            label="테이블 이름"
            value={card.name}
            commit={(name) =>
              editMessage(
                ErdItemType.enum.table,
                updateErdTable(doc, card.id, { name }, undoOrigin),
              )
            }
            onDone={() => edit(null)}
          />
        ) : (
          <span className="block truncate">{card.name}</span>
        )}
      </div>
      <Menu
        label={`${card.name} 테이블 메뉴`}
        trigger={(props) => (
          <IconButton
            {...props}
            variant="ghost"
            size="sm"
            label={`${card.name} 테이블 메뉴`}
            icon={<Ellipsis />}
          />
        )}
      >
        <MenuItem icon={<Pencil />} onSelect={rename}>
          이름 바꾸기
        </MenuItem>
        <MenuItem
          icon={<Trash2 />}
          tone="danger"
          onSelect={() => deleteFixedItem(doc, card.id, undoOrigin)}
        >
          테이블 삭제
        </MenuItem>
      </Menu>
    </div>
  );
}
