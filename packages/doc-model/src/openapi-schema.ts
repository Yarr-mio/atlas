import {
  ApiItemType,
  ApiSchemaKind,
  FIXED_DOC_TEXT_MAX,
  IdentifierName,
  REF_LIST_TYPE,
} from '@polaris/schema';
import { enumTypeOf, type SpecNode } from './api-spec-nodes.ts';
import {
  type ObjectShape,
  OpenApiComponents,
  type SharedSchema,
  typesOf,
} from './openapi-component.ts';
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
import { OpenApiTypeReader } from './openapi-type-reader.ts';
import { Extension, JsonType } from './openapi-types.ts';

/** 필드 표로 옮길 수 없는 객체의 부분 */
const LOST_IN_OBJECT = ['anyOf', 'oneOf'] as const;

/** 요청 · 응답 본문 */
export interface ReadBody {
  readonly schema: string | null;
  readonly list: boolean;
  /** 공용 스키마를 가리키면 없다(문서에 남아 있던 필드는 그대로 둔다) */
  readonly fields?: readonly SpecNode[];
}

/** 공용 스키마 · 필드 · 본문을 읽는다 */
export class OpenApiSchemas {
  readonly types: OpenApiTypeReader;
  private readonly context: OpenApiContext;
  private readonly components: OpenApiComponents;

  constructor(context: OpenApiContext) {
    this.context = context;
    this.components = new OpenApiComponents(context);
    this.types = new OpenApiTypeReader(context, this.components);
  }

  /** 공용 스키마들. 파일에 components.schemas가 없으면 말하지 않은 것 */
  nodes(): SpecNode[] | undefined {
    return this.components.source === undefined
      ? this.context.absent([])
      : this.components
          .sharedSchemas()
          .map(({ schema, value }) => this.schemaNode(schema, value));
  }

  private schemaNode(
    { kind, name }: SharedSchema,
    value: JsonObject,
  ): SpecNode {
    const description = this.text(own(value, 'description'), name);
    this.context.countItem(name, description);
    const field =
      kind === ApiSchemaKind.enum.enum
        ? this.enumFields(value, name)
        : this.fields(value, name);
    return {
      type: ApiItemType.enum.schema,
      key: name,
      cells: { name, kind, description },
      children: { field },
    };
  }

  private enumFields(value: JsonObject, place: string): SpecNode[] {
    const descriptions = own(value, Extension.EnumDescriptions);
    const all = listOf(own(value, 'enum'));
    const values = all.filter((each) => each !== null);
    const written = values.every((each) => Number.isInteger(each))
      ? JsonType.Integer
      : JsonType.String;
    const isExact =
      written === JsonType.Integer ||
      values.every((each) => typeof each === 'string');
    if (!isExact || values.length < all.length || typesOf(value).nullable) {
      this.context.note(OpenApiNoteKind.Constraint, place);
    }
    this.types.noteLost({ ...value, enum: undefined }, place);
    const names = [
      ...new Set(values.map((each) => textOf(each) ?? JSON.stringify(each))),
    ].filter((name) => this.isFieldName(name, place));
    const dataType = enumTypeOf(
      names.map((name) => ({ name, dataType: written })),
    );
    return names.map((name) => {
      const description = this.text(own(descriptions, name), place);
      this.context.countItem(name, description);
      return {
        type: ApiItemType.enum.field,
        key: name,
        cells: { name, dataType, description },
      };
    });
  }

  private isFieldName(name: string, place: string): boolean {
    const ok = IdentifierName.safeParse(name).data === name;
    if (!ok) {
      this.context.note(OpenApiNoteKind.Field, `${place}.${name}`);
    }
    return ok;
  }

  /** 필드 표에 담지 못하는 객체의 부분: 임의 키 · 갈래 · 제한 · 없는 필드의 필수 표시 */
  private noteLost(
    { sources, required, properties }: ObjectShape,
    place: string,
  ): void {
    for (const source of sources) {
      this.types.noteLost(source, place);
      if (typesOf(source).nullable) {
        this.context.note(OpenApiNoteKind.Constraint, place);
      }
      if (
        isObject(own(source, 'additionalProperties')) ||
        LOST_IN_OBJECT.some((key) => own(source, key) !== undefined)
      ) {
        this.context.note(OpenApiNoteKind.Nested, place);
      }
    }
    for (const name of required) {
      if (!properties.has(name)) {
        this.context.note(OpenApiNoteKind.Field, `${place}.${name}`);
      }
    }
  }

  /** 객체 스키마의 필드들. 객체가 아니면 빈 목록 */
  private fields(schema: JsonObject, place: string): SpecNode[] {
    const shape = this.components.objectShape(schema);
    if (shape === null) {
      return [];
    }
    this.noteLost(shape, place);
    return [...shape.properties]
      .filter(([name]) => this.isFieldName(name, place))
      .map(([name, value]) => {
        const at = `${place}.${name}`;
        const description = this.text(own(value, 'description'), at);
        const { dataType, ref, nullable } = this.types.read(value, at);
        const required = shape.required.has(name);
        this.context.countItem(name, dataType, description);
        return {
          type: ApiItemType.enum.field,
          key: name,
          cells: { name, dataType, ref, required, nullable, description },
        };
      });
  }

  /** 길면 자르고 알린다. 없으면 말하지 않은 것 */
  text(value: unknown, place: string): string | undefined {
    const text = textOf(value);
    if (text === undefined) {
      return this.context.absent('');
    }
    if (text.length > FIXED_DOC_TEXT_MAX) {
      this.context.note(OpenApiNoteKind.Truncated, place);
    }
    return text.slice(0, FIXED_DOC_TEXT_MAX);
  }

  /** 요청 · 응답 본문: 공용 스키마 하나, 또는 그 자리에 적은 필드. 배열이면 list */
  body(value: unknown, place: string, list = false): ReadBody {
    this.context.step();
    const shared = this.components.sharedNameAt(refOf(value));
    this.types.skipDescription(value, place);
    if (shared !== undefined) {
      this.types.noteLost(value, place);
      return { schema: shared, list };
    }
    const schema = this.context.resolve(value);
    if (!isObject(schema)) {
      return { schema: null, list, fields: [] };
    }
    const [wrapped, ...others] = listOf(own(schema, 'allOf'));
    if (refOf(wrapped) !== undefined && others.length === 0) {
      return this.body(wrapped, place, list);
    }
    if (this.components.objectShape(schema) !== null) {
      return { schema: null, list, fields: this.fields(schema, place) };
    }
    return typesOf(schema).types.includes(JsonType.Array) && !list
      ? this.body(own(schema, 'items'), place, true)
      : this.typeBody(schema, place, list);
  }

  /** 객체도 배열도 아닌 본문. 하나로 좁혀지는 공용 스키마만 담는다 */
  private typeBody(schema: JsonObject, place: string, list: boolean): ReadBody {
    const { ref, dataType } = this.types.read(schema, place);
    if (ref !== null) {
      return { schema: ref, list: list || dataType === REF_LIST_TYPE };
    }
    if (Object.keys(schema).length > 0) {
      this.context.note(OpenApiNoteKind.Nested, place);
    }
    return { schema: null, list, fields: [] };
  }
}
