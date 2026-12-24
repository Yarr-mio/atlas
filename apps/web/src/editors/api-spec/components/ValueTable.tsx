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
import {
  Cell,
  RemoveCell,
  ROW_CLASS,
  SpecTable,
} from '@/editors/api-spec/components/SpecTable';
import { TextCell } from '@/editors/api-spec/components/TextCell';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { RULE } from '@/editors/api-spec/lib/api-labels';
import { freeName } from '@/editors/api-spec/lib/new-item';

const COLUMNS = ['값', '설명'];
const NEW_VALUE = 'value';

export interface ValueTableProps {
  parent: string;
  values: readonly ApiFieldView[];
}

/** enum 스키마의 값 표 */
export function ValueTable({ parent, values }: ValueTableProps) {
  const { doc, undoOrigin } = useApiSpec();
  const [newId, setNewId] = useState<string>();
  const add = () => {
    const name = freeName(
      NEW_VALUE,
      values.map((value) => value.name),
    );
    const edit = addApiField(doc, { parent, name }, {}, undoOrigin);
    setNewId(edit.ok ? edit.id : undefined);
  };
  return (
    <div className="flex flex-col gap-1">
      {values.length > 0 && (
        <SpecTable removable label="값" columns={COLUMNS}>
          {values.map(({ id, name, description }) => (
            <tr key={id} className={ROW_CLASS}>
              <Cell>
                <NameCell
                  label="값"
                  value={name}
                  rule={RULE.identifier}
                  autoFocus={id === newId}
                  onCommit={(text) =>
                    updateApiField(doc, id, { name: text }, undoOrigin)
                  }
                />
              </Cell>
              <Cell wide>
                <TextCell
                  label={`${name} 설명`}
                  value={description}
                  onChange={(text) =>
                    updateApiField(doc, id, { description: text }, undoOrigin)
                  }
                />
              </Cell>
              <RemoveCell>
                <RemoveButton
                  label={`${name} 값 지우기`}
                  onRemove={() => deleteFixedItem(doc, id, undoOrigin)}
                />
              </RemoveCell>
            </tr>
          ))}
        </SpecTable>
      )}
      <AddButton label="값 추가" onAdd={add} />
    </div>
  );
}
