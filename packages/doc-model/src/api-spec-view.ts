import {
  ApiItemType,
  ApiSchemaCells,
  EndpointCells,
  ErrorCodeCells,
  FieldCells,
  ParamCells,
  ResponseCells,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  childrenByParent,
  type FixedDocItems,
  fixedDocItems,
  type FixedItem,
  itemsOfType,
  live,
  membersOf,
} from './fixed-doc-items.ts';

/** 엔드포인트의 이름이자 위키링크 `[[API 명세#POST /saves]]`의 뒷부분 */
export function apiEndpointName({
  method,
  path,
}: Pick<EndpointCells, 'method' | 'path'>): string {
  return `${method.toUpperCase()} ${path}`;
}

export type ApiFieldView = Omit<FieldCells, 'parent'> & { readonly id: string };
export type ApiParamView = Omit<ParamCells, 'parent'> & { readonly id: string };
export type ApiResponseView = Omit<ResponseCells, 'parent'> & {
  readonly id: string;
  /** 공용 스키마를 고르지 않았을 때의 본문 필드 */
  readonly fields: readonly ApiFieldView[];
};

/** 지운 공용 스키마 · 에러 코드를 가리키던 참조는 끊긴 것으로 본다(null · 목록에서 빠짐) */
export interface ApiEndpointView extends EndpointCells {
  readonly id: string;
  readonly deleted: boolean;
  readonly name: string;
  readonly tags: readonly string[];
  readonly errors: readonly string[];
  readonly params: readonly ApiParamView[];
  readonly requestFields: readonly ApiFieldView[];
  readonly responses: readonly ApiResponseView[];
}

export interface ApiSchemaView extends ApiSchemaCells {
  readonly id: string;
  readonly deleted: boolean;
  readonly fields: readonly ApiFieldView[];
}

export interface ApiErrorCodeView extends ErrorCodeCells {
  readonly id: string;
  readonly deleted: boolean;
}

export interface ApiSpecView {
  readonly endpoints: readonly ApiEndpointView[];
  readonly schemas: readonly ApiSchemaView[];
  readonly errorCodes: readonly ApiErrorCodeView[];
}

/** 참조를 풀 때 쓰는 살아 있는 항목 */
interface Lookup {
  readonly schemas: ReadonlySet<string>;
  readonly errorCodes: ReadonlySet<string>;
  readonly fields: ReadonlyMap<string, readonly FixedItem<FieldCells>[]>;
}

const idsOf = (items: readonly { id: string }[]) =>
  new Set(items.map(({ id }) => id));

function liveRef(id: string | null, alive: ReadonlySet<string>): string | null {
  return id !== null && alive.has(id) ? id : null;
}

function fieldsOf(parent: string, lookup: Lookup): ApiFieldView[] {
  return (lookup.fields.get(parent) ?? []).map(({ id, cells }) => {
    const { parent: _parent, ...rest } = cells;
    return { id, ...rest, ref: liveRef(cells.ref, lookup.schemas) };
  });
}

function endpointView(
  { id, deleted, cells, raw }: FixedItem<EndpointCells>,
  params: readonly FixedItem<ParamCells>[],
  responses: readonly FixedItem<ResponseCells>[],
  lookup: Lookup,
): ApiEndpointView {
  return {
    id,
    deleted,
    ...cells,
    name: apiEndpointName(cells),
    requestSchema: liveRef(cells.requestSchema, lookup.schemas),
    tags: membersOf(raw, SetCellPrefix.Tag),
    errors: membersOf(raw, SetCellPrefix.Error).filter((code) =>
      lookup.errorCodes.has(code),
    ),
    params: params.map(({ id: paramId, cells: param }) => {
      const { parent: _parent, ...rest } = param;
      return { id: paramId, ...rest };
    }),
    requestFields: fieldsOf(id, lookup),
    responses: responses.map(({ id: responseId, cells: response }) => {
      const { parent: _parent, ...rest } = response;
      return {
        id: responseId,
        ...rest,
        schema: liveRef(response.schema, lookup.schemas),
        fields: fieldsOf(responseId, lookup),
      };
    }),
  };
}

/** 지운 항목까지 담은 API 명세(anchor 투영 · 이력 비교용) */
export function apiSpecOf(items: FixedDocItems): ApiSpecView {
  const schemas = itemsOfType(items, ApiItemType.enum.schema, ApiSchemaCells);
  const errorCodes = itemsOfType(
    items,
    ApiItemType.enum.error_code,
    ErrorCodeCells,
  );
  const lookup: Lookup = {
    schemas: idsOf(live(schemas)),
    errorCodes: idsOf(live(errorCodes)),
    fields: childrenByParent(
      itemsOfType(items, ApiItemType.enum.field, FieldCells),
    ),
  };
  const params = childrenByParent(
    itemsOfType(items, ApiItemType.enum.param, ParamCells),
  );
  const responses = childrenByParent(
    itemsOfType(items, ApiItemType.enum.response, ResponseCells),
  );
  return {
    endpoints: itemsOfType(items, ApiItemType.enum.endpoint, EndpointCells).map(
      (item) =>
        endpointView(
          item,
          params.get(item.id) ?? [],
          responses.get(item.id) ?? [],
          lookup,
        ),
    ),
    schemas: schemas.map(({ id, deleted, cells }) => ({
      id,
      deleted,
      ...cells,
      fields: fieldsOf(id, lookup),
    })),
    errorCodes: errorCodes.map(({ id, deleted, cells }) => ({
      id,
      deleted,
      ...cells,
    })),
  };
}

/** 편집 화면이 읽는 API 명세(살아 있는 항목만, 순서대로) */
export function selectApiSpec(doc: Y.Doc): ApiSpecView {
  const view = apiSpecOf(fixedDocItems(doc));
  return {
    endpoints: live(view.endpoints),
    schemas: live(view.schemas),
    errorCodes: live(view.errorCodes),
  };
}
