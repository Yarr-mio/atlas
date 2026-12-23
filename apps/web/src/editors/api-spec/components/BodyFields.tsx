import type { ApiFieldView } from '@polaris/doc-model';
import { FieldTable } from '@/editors/api-spec/components/FieldTable';
import { SharedFieldTable } from '@/editors/api-spec/components/SharedFieldTable';
import { useApiSpec } from '@/editors/api-spec/hooks/api-spec-context';

export interface BodyFieldsProps {
  label: string;
  /** 필드를 직접 적을 때의 부모(엔드포인트 · 응답) */
  parent: string;
  schema: string | null;
  fields: readonly ApiFieldView[];
}

/** 본문의 필드: 고른 공용 스키마의 것(읽기) 또는 그 자리에 적은 것(편집) */
export function BodyFields({ label, parent, schema, fields }: BodyFieldsProps) {
  const { spec } = useApiSpec();
  const shared = spec.schemas.find(({ id }) => id === schema);
  return shared ? (
    <SharedFieldTable schema={shared} />
  ) : (
    <FieldTable label={label} parent={parent} fields={fields} />
  );
}
