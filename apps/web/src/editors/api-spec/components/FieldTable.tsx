import {
  addApiField,
  type ApiFieldView,
  deleteFixedItem,
  updateApiField,
} from '@polaris/doc-model';
import { useState } from 'react';
import { AddButton } from '@/editors/api-spec/components/AddButton';
import { NameCell } from '@/editors/api-spec/components/NameCell';
import { RemoveButton } from '@/editors/api-spec/components/RemoveButton';
import { RequiredCell } from '@/editors/api-spec/components/RequiredCell';
import {
  Cell,
  RemoveCell,
  ROW_CLASS,
  SpecTable,
} from '@/editors/api-spec/components/SpecTable';
import { TextCell } from '@/editors/api-spec/components/TextCell';
import { TypePicker } from '@/editors/api-spec/components/TypePicker';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { RULE } from '@/editors/api-spec/lib/api-labels';
import { freeName } from '@/editors/api-spec/lib/new-item';

const COLUMNS = ['필드', '타입', '필수', '설명'];
const NEW_FIELD = 'field';

export interface FieldTableProps {
  label: string;
  /** 공용 스키마 · 엔드포인트(요청 본문) · 응답 */
  parent: string;
  fields: readonly ApiFieldView[];
}

function FieldRow({ field, isNew }: { field: ApiFieldView; isNew: boolean }) {
  const { doc, undoOrigin } = useApiSpec();
  const { id, name, required, description } = field;
  const update = (patch: Parameters<typeof updateApiField>[2]) =>
    updateApiField(doc, id, patch, undoOrigin);
  return (
    <tr className={ROW_CLASS}>
      <Cell>
        <NameCell
          label="필드 이름"
          value={name}
          rule={RULE.identifier}
          autoFocus={isNew}
          onCommit={(text) => update({ name: text })}
        />
      </Cell>
      <Cell>
        <TypePicker name={name} value={field} onChange={update} />
      </Cell>
      <Cell>
        <RequiredCell
          name={name}
          required={required}
          onChange={(next) => update({ required: next })}
        />
      </Cell>
      <Cell wide>
        <TextCell
          label={`${name} 설명`}
          value={description}
          onChange={(text) => update({ description: text })}
        />
      </Cell>
      <RemoveCell>
        <RemoveButton
          label={`${name} 필드 지우기`}
          onRemove={() => deleteFixedItem(doc, id, undoOrigin)}
        />
      </RemoveCell>
    </tr>
  );
}

/** 고칠 수 있는 필드 표. 필드가 없으면 `＋ 필드 추가`만 보인다 */
export function FieldTable({ label, parent, fields }: FieldTableProps) {
  const { doc, undoOrigin } = useApiSpec();
  const [newId, setNewId] = useState<string>();
  const add = () => {
    const name = freeName(
      NEW_FIELD,
      fields.map((field) => field.name),
    );
    const edit = addApiField(doc, { parent, name }, {}, undoOrigin);
    setNewId(edit.ok ? edit.id : undefined);
  };
  return (
    <div className="flex flex-col gap-1">
      {fields.length > 0 && (
        <SpecTable removable label={label} columns={COLUMNS}>
          {fields.map((field) => (
            <FieldRow key={field.id} field={field} isNew={field.id === newId} />
          ))}
        </SpecTable>
      )}
      <AddButton label="필드 추가" onAdd={add} />
    </div>
  );
}
