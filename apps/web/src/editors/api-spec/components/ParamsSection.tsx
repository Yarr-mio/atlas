import {
  addApiParam,
  type ApiEndpointView,
  type ApiParamView,
  deleteFixedItem,
  updateApiParam,
} from '@polaris/doc-model';
import { useState } from 'react';
import { AddButton } from '@/editors/api-spec/components/AddButton';
import { BadgeMenu } from '@/editors/api-spec/components/BadgeMenu';
import { NameCell } from '@/editors/api-spec/components/NameCell';
import { RemoveButton } from '@/editors/api-spec/components/RemoveButton';
import { RequiredCell } from '@/editors/api-spec/components/RequiredCell';
import { Section } from '@/editors/api-spec/components/Section';
import {
  Cell,
  RemoveCell,
  ROW_CLASS,
  SpecTable,
} from '@/editors/api-spec/components/SpecTable';
import { TextCell } from '@/editors/api-spec/components/TextCell';
import { TypePicker } from '@/editors/api-spec/components/TypePicker';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { PARAM_IN_OPTIONS, RULE } from '@/editors/api-spec/lib/api-labels';
import { freeName } from '@/editors/api-spec/lib/new-item';

const COLUMNS = ['이름', '위치', '타입', '필수', '설명'];
const NEW_PARAM = 'param';

function ParamRow({ param, isNew }: { param: ApiParamView; isNew: boolean }) {
  const { doc, undoOrigin } = useApiSpec();
  const { id, name, dataType, required, description } = param;
  const update = (patch: Parameters<typeof updateApiParam>[2]) =>
    updateApiParam(doc, id, patch, undoOrigin);
  return (
    <tr className={ROW_CLASS}>
      <Cell>
        <NameCell
          label="매개변수 이름"
          value={name}
          rule={RULE.identifier}
          autoFocus={isNew}
          onCommit={(text) => update({ name: text })}
        />
      </Cell>
      <Cell>
        <BadgeMenu
          label={`${name} 위치`}
          value={param.in}
          options={PARAM_IN_OPTIONS}
          tone="neutral"
          onChange={(next) => update({ in: next })}
        />
      </Cell>
      <Cell>
        <TypePicker
          name={name}
          value={{ dataType, ref: null, nullable: false }}
          basicOnly
          onChange={({ dataType: next }) => update({ dataType: next })}
        />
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
          label={`${name} 매개변수 지우기`}
          onRemove={() => deleteFixedItem(doc, id, undoOrigin)}
        />
      </RemoveCell>
    </tr>
  );
}

/** 경로 · 쿼리 · 헤더 매개변수 */
export function ParamsSection({ endpoint }: { endpoint: ApiEndpointView }) {
  const { doc, undoOrigin } = useApiSpec();
  const [newId, setNewId] = useState<string>();
  const { id: parent, params } = endpoint;
  const add = () => {
    const name = freeName(
      NEW_PARAM,
      params.map((param) => param.name),
    );
    const edit = addApiParam(doc, { parent, name }, {}, undoOrigin);
    setNewId(edit.ok ? edit.id : undefined);
  };
  return (
    <Section title="매개변수">
      <div className="flex flex-col gap-1">
        {params.length > 0 && (
          <SpecTable removable label="매개변수" columns={COLUMNS}>
            {params.map((param) => (
              <ParamRow
                key={param.id}
                param={param}
                isNew={param.id === newId}
              />
            ))}
          </SpecTable>
        )}
        <AddButton label="매개변수 추가" onAdd={add} />
      </div>
    </Section>
  );
}
