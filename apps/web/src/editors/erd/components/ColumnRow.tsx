import { erdColumnName, moveFixedItem } from '@polaris/doc-model';
import { GripVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  CanvasDropZone,
  CanvasHandle,
  CanvasHandleSide,
} from '@/editors/canvas';
import { InlineInput } from '@/editors/erd/components/InlineInput';
import {
  EditField,
  type ErdEditorValue,
} from '@/editors/erd/hooks/erd-editor-context';
import {
  columnDragSource,
  columnDropTarget,
} from '@/editors/erd/lib/column-drag';
import { dropAfter } from '@/editors/erd/lib/column-order';
import { editColumn } from '@/editors/erd/lib/edit-column';
import { COLUMN_GRID } from '@/editors/erd/lib/erd-config';
import type { ErdCard, ErdCardColumn } from '@/editors/erd/lib/erd-model';
import { RelationPickButton } from '@/editors/erd/relations/components/RelationPickButton';
import {
  columnDropHandle,
  columnHandles,
} from '@/editors/erd/relations/lib/relation-ends';
import { cx } from '@/ui';

const FIELD_LABEL: Readonly<Record<EditField, string>> = {
  name: '컬럼 이름',
  dataType: '타입',
};
const NULLABLE_MARK = '?';

export interface ColumnRowProps extends Pick<
  ErdEditorValue,
  'doc' | 'undoOrigin' | 'editing' | 'edit' | 'linking'
> {
  card: ErdCard;
  column: ErdCardColumn;
  focused: boolean;
}

/** 키 칸: PK · FK 글자. 끌면 컬럼 순서를 바꾼다 */
function KeyCell({ card, column }: Pick<ColumnRowProps, 'card' | 'column'>) {
  return (
    <span
      role="cell"
      title="끌어서 순서 바꾸기"
      {...columnDragSource(card.id, column.id)}
      className="nodrag nopan relative flex h-full cursor-grab items-center gap-1 border-r border-border-subtle px-2 text-tiny font-medium"
    >
      <GripVertical
        aria-hidden
        className="absolute right-0 size-2.5 text-icon-subtle opacity-0 group-hover/row:opacity-100"
      />
      {column.pk && <span className="text-status-warning-fg">PK</span>}
      {column.fk && <span className="text-text-accent">FK</span>}
    </span>
  );
}

interface EditableCellProps extends ColumnRowProps {
  field: EditField;
  className?: string;
  children: ReactNode;
}

/** 더블클릭하면 그 자리에서 고치는 칸(이름 · 타입) */
function EditableCell({
  field,
  className,
  children,
  ...row
}: EditableCellProps) {
  const { doc, undoOrigin, editing, edit, column } = row;
  const open = editing?.id === column.id && editing.field === field;
  return (
    <span
      role="cell"
      onDoubleClick={() => edit({ id: column.id, field })}
      className={cx('min-w-0 px-2', !open && 'truncate', className)}
    >
      {open ? (
        <InlineInput
          label={FIELD_LABEL[field]}
          value={column[field]}
          commit={(text) =>
            editColumn(doc, column.id, { [field]: text }, undoOrigin)
          }
          onDone={() => edit(null)}
        />
      ) : (
        children
      )}
    </span>
  );
}

function ColumnHandles({ id, name }: { id: string; name: string }) {
  const handles = columnHandles(id);
  return (
    <>
      <CanvasHandle
        id={handles.left}
        side={CanvasHandleSide.Left}
        label={`${name} 왼쪽 연결점`}
      />
      <CanvasHandle
        id={handles.right}
        side={CanvasHandleSide.Right}
        label={`${name} 연결점`}
      />
    </>
  );
}

/** 테이블 카드의 컬럼 한 줄: 키 · 이름 · 타입(nullable이면 `?`) · 양옆 연결점 */
export function ColumnRow(props: ColumnRowProps) {
  const { doc, undoOrigin, card, column, linking, focused } = props;
  const name = erdColumnName(card.name, column.name);
  return (
    <div
      role="row"
      aria-label={name}
      data-linked={column.linked || undefined}
      {...columnDropTarget(card.id, (id) => {
        const after = dropAfter(card.columns, id, column.id);
        if (after !== undefined) {
          moveFixedItem(doc, id, { after }, undoOrigin);
        }
      })}
      className={cx(
        'erd-column group/row relative h-[33px] border-b border-border-subtle text-body-sm',
        COLUMN_GRID,
        focused && 'bg-surface-selected',
      )}
    >
      <CanvasDropZone id={columnDropHandle(column.id)} />
      <KeyCell card={card} column={column} />
      <EditableCell
        {...props}
        field={EditField.Name}
        className={column.duplicate ? 'text-text-danger' : undefined}
      >
        {column.name}
      </EditableCell>
      <EditableCell
        {...props}
        field={EditField.DataType}
        className="border-l border-border-subtle"
      >
        {column.dataType}
        {column.nullable && NULLABLE_MARK}
      </EditableCell>
      <ColumnHandles id={column.id} name={name} />
      {linking && (
        <RelationPickButton
          linking={linking}
          columnId={column.id}
          name={name}
        />
      )}
    </div>
  );
}
