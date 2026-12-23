import { ApiSchemaCells, FieldCells } from '@polaris/schema';
import type { ApiFieldView, ApiSchemaView } from './api-spec-view.ts';
import {
  type ContractDigest,
  contractById,
  contractCells,
} from './fixed-doc-anchor.ts';
import { canonicalJson } from './projection.ts';
import { referenceGroups } from './reference-groups.ts';

/** 설명 글 · ERD 테이블 연결은 계약이 아니다 */
const FIELD_NOT_CONTRACT = ['description'];
const SCHEMA_NOT_CONTRACT = ['erdTable', 'description'];

export const fieldsContract = (fields: readonly ApiFieldView[]) =>
  contractById(FieldCells, fields, FIELD_NOT_CONTRACT);

/** 필드가 가리키는 공용 스키마 */
export const fieldRefsOf = (fields: readonly ApiFieldView[]) =>
  fields.flatMap(({ ref }) => ref ?? []);

export function schemaContract({
  id: _id,
  deleted: _deleted,
  fields,
  ...cells
}: ApiSchemaView) {
  return contractCells(
    ApiSchemaCells,
    { ...cells, fields: fieldsContract(fields) },
    SCHEMA_NOT_CONTRACT,
  );
}

/**
 * 공용 스키마 id → 그 스키마와 거기서 닿는 스키마 전체의 해시. 가리키는 스키마는 이미 구한 해시로 담으므로
 * 스키마마다 한 번만 계산한다. 서로 가리키는 스키마는 묶음 하나로 계산해 모두 같은 해시가 되고, 어디서 시작해도 같다
 */
export function schemaDigests(
  schemas: readonly ApiSchemaView[],
  digest: ContractDigest,
): ReadonlyMap<string, string> {
  const byId = new Map(schemas.map((schema) => [schema.id, schema]));
  const refsOf = (id: string) =>
    fieldRefsOf(byId.get(id)?.fields ?? []).filter((ref) => byId.has(ref));
  const digests = new Map<string, string>();
  for (const group of referenceGroups(byId.keys(), refsOf)) {
    const outside = group.flatMap(refsOf).flatMap((ref) => {
      const known = digests.get(ref);
      return known === undefined ? [] : [[ref, known] as const];
    });
    const value = digest(
      canonicalJson({
        schemas: Object.fromEntries(
          group.flatMap((id) => {
            const schema = byId.get(id);
            return schema ? [[id, schemaContract(schema)]] : [];
          }),
        ),
        refs: Object.fromEntries(outside),
      }),
    );
    group.forEach((id) => digests.set(id, value));
  }
  return digests;
}
