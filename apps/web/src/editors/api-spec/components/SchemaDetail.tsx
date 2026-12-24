import {
  type ApiSchemaView,
  deleteFixedItem,
  updateApiSchema,
} from '@polaris/doc-model';
import { ApiSchemaKind } from '@polaris/schema';
import { useState } from 'react';
import { BadgeMenu } from '@/editors/api-spec/components/BadgeMenu';
import { DeleteUsedDialog } from '@/editors/api-spec/components/DeleteUsedDialog';
import { DuplicateNotice } from '@/editors/api-spec/components/DuplicateNotice';
import { FieldTable } from '@/editors/api-spec/components/FieldTable';
import { ItemMenu } from '@/editors/api-spec/components/ItemMenu';
import { NameCell } from '@/editors/api-spec/components/NameCell';
import { SchemaUsages } from '@/editors/api-spec/components/SchemaUsages';
import { Section } from '@/editors/api-spec/components/Section';
import { TextCell } from '@/editors/api-spec/components/TextCell';
import { ValueTable } from '@/editors/api-spec/components/ValueTable';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { RULE, SCHEMA_KIND_OPTIONS } from '@/editors/api-spec/lib/api-labels';
import { schemaUsage, type SchemaUsage } from '@/editors/api-spec/lib/usages';

const usersOf = ({ endpoints, schemas }: SchemaUsage) => [
  ...endpoints.map(({ endpoint }) => endpoint.name),
  ...schemas.map(({ schema }) => schema.name),
];

interface SchemaPartProps {
  schema: ApiSchemaView;
  usage: SchemaUsage;
}

/** 이름과 메뉴. 쓰는 곳이 있으면 지우기 전에 알린다 */
function SchemaTitle({ schema: { id, name }, usage }: SchemaPartProps) {
  const { doc, undoOrigin } = useApiSpec();
  const [asking, setAsking] = useState(false);
  const remove = () => deleteFixedItem(doc, id, undoOrigin);
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <NameCell
          label="스키마 이름"
          value={name}
          rule={RULE.schemaName}
          onCommit={(text) =>
            updateApiSchema(doc, id, { name: text }, undoOrigin)
          }
          box="title"
        />
      </div>
      <ItemMenu
        name={name}
        onDelete={() => (usage.count > 0 ? setAsking(true) : remove())}
      />
      {asking && (
        <DeleteUsedDialog
          kind="공용 스키마"
          name={name}
          users={usersOf(usage)}
          onClose={() => setAsking(false)}
          onConfirm={remove}
        />
      )}
    </div>
  );
}

/** 공용 스키마 상세(D12-2): 이름 · 설명 · 종류, 필드 또는 enum 값, 사용처, ERD 연결 */
export function SchemaDetail({ schema }: { schema: ApiSchemaView }) {
  const { doc, undoOrigin, spec, renderErdLink } = useApiSpec();
  const { id, name, description, kind, erdTable, fields } = schema;
  const usage = schemaUsage(spec, id);
  const isEnum = kind === ApiSchemaKind.enum.enum;
  const update = (patch: Parameters<typeof updateApiSchema>[2]) =>
    updateApiSchema(doc, id, patch, undoOrigin);
  return (
    <article aria-label={name} className="flex flex-col gap-5">
      <DuplicateNotice id={id} />
      <div className="flex flex-col gap-3">
        <SchemaTitle schema={schema} usage={usage} />
        <TextCell
          label="설명"
          placeholder="설명 추가"
          value={description}
          onChange={(text) => update({ description: text })}
          className="text-body text-text-secondary"
        />
        <div className="flex">
          <BadgeMenu
            label="종류"
            value={kind}
            options={SCHEMA_KIND_OPTIONS}
            tone="neutral"
            dot
            onChange={(next) => update({ kind: next })}
          />
        </div>
      </div>
      <Section title={isEnum ? '값' : '필드'}>
        {isEnum ? (
          <ValueTable parent={id} values={fields} />
        ) : (
          <FieldTable label="필드" parent={id} fields={fields} />
        )}
      </Section>
      <SchemaUsages usage={usage} />
      {renderErdLink && (
        <Section title="ERD 연결">
          {renderErdLink({
            tableId: erdTable,
            onChange: (tableId) => update({ erdTable: tableId }),
          })}
        </Section>
      )}
    </article>
  );
}
