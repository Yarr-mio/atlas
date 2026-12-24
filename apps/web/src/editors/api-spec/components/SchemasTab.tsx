import { addApiSchema } from '@polaris/doc-model';
import { ApiSchemaKind } from '@polaris/schema';
import { useState } from 'react';
import { AddItemDialog } from '@/editors/api-spec/components/AddItemDialog';
import type { ItemsTabProps } from '@/editors/api-spec/components/EndpointsTab';
import { ListItem } from '@/editors/api-spec/components/ListItem';
import { EmptyDetail, ListPane } from '@/editors/api-spec/components/ListPane';
import { SchemaDetail } from '@/editors/api-spec/components/SchemaDetail';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';
import { RULE, SCHEMA_KIND_OPTIONS } from '@/editors/api-spec/lib/api-labels';
import { Select } from '@/ui';

/** 공용 스키마 탭(D12-2) */
export function SchemasTab({ selectedId, onCreated }: ItemsTabProps) {
  const { doc, undoOrigin, spec } = useApiSpec();
  const { schemas } = spec;
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<ApiSchemaKind>(ApiSchemaKind.enum.object);
  const selected = schemas.find(({ id }) => id === selectedId) ?? schemas[0];
  return (
    <>
      <ListPane
        title="스키마"
        count={schemas.length}
        addLabel="새 스키마"
        onAdd={() => setAdding(true)}
        list={
          <ul className="flex flex-col gap-0.5 pt-1">
            {schemas.map(({ id, name }) => (
              <ListItem key={id} id={id} selected={id === selected?.id}>
                <span className="min-w-0 truncate font-mono">{name}</span>
              </ListItem>
            ))}
          </ul>
        }
        detail={
          selected ? (
            <SchemaDetail key={selected.id} schema={selected} />
          ) : (
            <EmptyDetail>
              공용 스키마가 없습니다. 여러 곳에서 같이 쓰는 본문을 ＋로
              만드세요.
            </EmptyDetail>
          )
        }
      />
      {adding && (
        <AddItemDialog
          title="새 공용 스키마"
          nameLabel="이름"
          placeholder="SavedPosting"
          rule={RULE.schemaName}
          extra={
            <Select
              label="종류"
              value={kind}
              options={SCHEMA_KIND_OPTIONS}
              onChange={setKind}
            />
          }
          onAdd={(name) => addApiSchema(doc, { name, kind }, {}, undoOrigin)}
          onOpen={onCreated}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}
