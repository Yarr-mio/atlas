import { FIXED_DOC_NAME_MAX, REF_LIST_TYPE } from '@polaris/schema';
import { REF_TYPE } from './api-spec-nodes.ts';
import { type OpenApiComponents, typesOf } from './openapi-component.ts';
import {
  isObject,
  type JsonObject,
  listOf,
  type OpenApiContext,
  OpenApiNoteKind,
  own,
  refOf,
  textOf,
} from './openapi-context.ts';
import { CONSTRAINT_KEYS, SCHEMA_KEYS } from './openapi-keys.ts';
import {
  Extension,
  JsonType,
  LIST_SUFFIX,
  scalarType,
} from './openapi-types.ts';

const UNION = ' | ';
const DESCRIPTION = 'description';
const VARIANT_KEYS = ['anyOf', 'oneOf', 'allOf'] as const;

/** 타입 칸 하나. ref는 공용 스키마 이름, dataType이 REF_LIST_TYPE이면 그 배열 */
export interface ReadType {
  readonly dataType: string;
  readonly ref: string | null;
  readonly nullable: boolean;
}

const plain = (dataType: string, nullable = false): ReadType => ({
  dataType,
  ref: null,
  nullable,
});

const isNullSchema = (value: unknown) => own(value, 'type') === JsonType.Null;

const variantsOf = (value: JsonObject) =>
  VARIANT_KEYS.map((key) => listOf(own(value, key))).find(
    (variants) => variants.length > 0,
  );

function typeName({ dataType, ref }: ReadType): string {
  if (ref === null) {
    return dataType;
  }
  return dataType === REF_LIST_TYPE ? `${ref}${LIST_SUFFIX}` : ref;
}

/** 스키마 자리 하나를 필드 · 매개변수의 타입 칸으로 읽는다 */
export class OpenApiTypeReader {
  private readonly context: OpenApiContext;
  private readonly components: OpenApiComponents;
  /** 풀고 있는 `$ref`. 자기를 다시 가리키면 거기서 멈춘다 */
  private readonly opening = new Set<string>();

  constructor(context: OpenApiContext, components: OpenApiComponents) {
    this.context = context;
    this.components = components;
  }

  /** 담을 칸이 없는 제한과 모르는 칸을 알린다 */
  noteLost(schema: unknown, place: string): void {
    const isLimited =
      CONSTRAINT_KEYS.some((key) => own(schema, key) !== undefined) ||
      own(schema, 'additionalProperties') === false;
    if (isLimited) {
      this.context.note(OpenApiNoteKind.Constraint, place);
    }
    this.context.unread(schema, SCHEMA_KEYS, place);
  }

  /** 담을 자리가 없는 곳(배열의 원소 · 본문)의 설명 */
  skipDescription(value: unknown, place: string): void {
    if (own(value, DESCRIPTION) !== undefined) {
      this.context.skip(DESCRIPTION, place);
    }
  }

  read(value: unknown, place: string): ReadType {
    this.context.step();
    this.noteLost(value, place);
    const ref = refOf(value);
    if (ref !== undefined) {
      return this.refType(ref, place);
    }
    const schema = isObject(value) ? value : {};
    const { types, nullable } = typesOf(schema);
    const canBeNull = nullable || own(schema, Extension.Nullable) === true;
    const custom = textOf(own(schema, Extension.Type));
    if (custom !== undefined) {
      return plain(this.short(custom, place), canBeNull);
    }
    const variants = variantsOf(schema);
    if (variants !== undefined) {
      return this.variantType(variants, canBeNull, place);
    }
    return { ...this.plainType(schema, types, place), nullable: canBeNull };
  }

  private readInner(value: unknown, place: string): ReadType {
    this.skipDescription(value, place);
    return this.read(value, place);
  }

  private refType(ref: string, place: string): ReadType {
    const target = this.context.lookup(ref);
    const shared = this.components.sharedNameAt(ref);
    if (shared !== undefined) {
      return { dataType: REF_TYPE, ref: shared, nullable: false };
    }
    if (this.opening.has(ref)) {
      // `$ref`끼리만 도는 고리는 여기서 거부된다. 배열 · 객체를 거쳐 도는 것은 이 자리에서 끊는다
      this.context.resolve(target);
      this.context.note(OpenApiNoteKind.Nested, place);
      return plain(REF_TYPE);
    }
    this.context.charge(target);
    this.opening.add(ref);
    try {
      return this.read(target, place);
    } finally {
      this.opening.delete(ref);
    }
  }

  /** anyOf · oneOf · allOf. null을 뺀 하나만 남으면 그 타입이고, 여럿이면 이름을 이어 적는다 */
  private variantType(
    variants: readonly unknown[],
    nullable: boolean,
    place: string,
  ): ReadType {
    const rest = variants.filter((each) => !isNullSchema(each));
    const canBeNull = nullable || rest.length < variants.length;
    const read = rest.map((each) => this.readInner(each, place));
    const [only] = read;
    if (only !== undefined && read.length === 1) {
      return { ...only, nullable: canBeNull || only.nullable };
    }
    this.context.note(OpenApiNoteKind.Nested, place);
    const names = [...new Set(read.map(typeName))].join(UNION);
    return plain(names === '' ? REF_TYPE : this.short(names, place), canBeNull);
  }

  private plainType(
    schema: JsonObject,
    types: readonly string[],
    place: string,
  ): ReadType {
    const items = own(schema, 'items');
    const [only] = types.length > 1 ? [] : types;
    if (
      only === JsonType.Array ||
      (types.length === 0 && items !== undefined)
    ) {
      return items === undefined
        ? plain(REF_LIST_TYPE)
        : this.listType(items, place);
    }
    if (
      isObject(own(schema, 'properties')) ||
      isObject(own(schema, 'additionalProperties'))
    ) {
      this.context.note(OpenApiNoteKind.Nested, place);
      return plain(REF_TYPE);
    }
    if (types.length > 1) {
      return plain(this.short(types.join(UNION), place));
    }
    const { text, known } = scalarType(only, textOf(own(schema, 'format')));
    if (!known) {
      this.context.note(OpenApiNoteKind.Constraint, place);
    }
    return plain(text);
  }

  private listType(items: unknown, place: string): ReadType {
    const inner = this.readInner(items, place);
    if (inner.ref === null) {
      return plain(this.short(`${inner.dataType}${LIST_SUFFIX}`, place));
    }
    if (inner.dataType === REF_LIST_TYPE) {
      this.context.note(OpenApiNoteKind.Nested, place);
      return plain(REF_LIST_TYPE);
    }
    return { dataType: REF_LIST_TYPE, ref: inner.ref, nullable: false };
  }

  /** 타입 칸에 담기는 길이로 */
  private short(text: string, place: string): string {
    const trimmed = text.trim();
    if (trimmed.length <= FIXED_DOC_NAME_MAX) {
      return trimmed;
    }
    this.context.note(OpenApiNoteKind.Nested, place);
    return REF_TYPE;
  }
}
