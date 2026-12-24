import type { ApiFieldView, ApiSchemaView } from '@polaris/doc-model';
import { ApiSchemaKind } from '@polaris/schema';
import {
  Cell,
  ROW_CLASS,
  SpecTable,
} from '@/editors/api-spec/components/SpecTable';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { typeLabel } from '@/editors/api-spec/lib/type-label';

const FIELD_COLUMNS = ['필드', '타입', '필수', '설명'];
const VALUE_COLUMNS = ['값', '설명'];

/** 요청 · 응답이 고른 공용 스키마의 필드(D12). 고치는 곳은 공용 스키마 탭이라 여기서는 읽기만 한다 */
export function SharedFieldTable({ schema }: { schema: ApiSchemaView }) {
  const { spec } = useApiSpec();
  const names = new Map(spec.schemas.map(({ id, name }) => [id, name]));
  const isEnum = schema.kind === ApiSchemaKind.enum.enum;
  const row = (field: ApiFieldView) => (
    <tr key={field.id} className={ROW_CLASS}>
      <Cell>
        <span className="font-mono">{field.name}</span>
      </Cell>
      {!isEnum && (
        <>
          <Cell>
            <span className="font-mono whitespace-nowrap">
              {typeLabel(field, names)}
            </span>
          </Cell>
          <Cell>{field.required && '예'}</Cell>
        </>
      )}
      <Cell wide>
        <span className="whitespace-pre-wrap">{field.description}</span>
      </Cell>
    </tr>
  );
  return schema.fields.length === 0 ? (
    <p className="text-body-sm text-text-tertiary">
      {schema.name}에 적은 필드가 없습니다.
    </p>
  ) : (
    <SpecTable
      label={`${schema.name} 필드`}
      columns={isEnum ? VALUE_COLUMNS : FIELD_COLUMNS}
    >
      {schema.fields.map(row)}
    </SpecTable>
  );
}
