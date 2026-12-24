import { ApiSchemaKind, FIXED_DOC_NAME_MAX } from '@polaris/schema';
import {
  isObject,
  type JsonObject,
  listOf,
  type OpenApiContext,
  OpenApiNoteKind,
  OpenApiProblem,
  OpenApiRejected,
  own,
  pointerTokens,
  refOf,
  textOf,
} from './openapi-context.ts';
import { JsonType } from './openapi-types.ts';

const COMPONENT_SCHEMA = '#/components/schemas/';
/** `components` · `schemas` */
const COMPONENT_DEPTH = 2;
/** allOf를 합치며 들어가는 깊이 */
const MAX_ALL_OF = 32;
const PASCAL_CASE = /^[A-Z][A-Za-z0-9]*$/;
const NOT_NAME = /[^A-Za-z0-9]+/;

/** 공용 스키마가 되는 컴포넌트. 원래 이름은 PascalCase로 바꾼다 */
export interface SharedSchema {
  readonly kind: ApiSchemaKind;
  readonly name: string;
}

export interface ObjectShape {
  readonly properties: ReadonlyMap<string, unknown>;
  readonly required: ReadonlySet<string>;
  /** 합친 스키마들(자기 포함). 못 담은 칸을 찾을 때 본다 */
  readonly sources: readonly JsonObject[];
}

/** `type`에서 null을 뺀 것들과 null을 받는지 */
export function typesOf(schema: JsonObject): {
  types: string[];
  nullable: boolean;
} {
  const type = own(schema, 'type');
  const all = (Array.isArray(type) ? type : [type]).flatMap(
    (each) => textOf(each) ?? [],
  );
  return {
    types: all.filter((each) => each !== JsonType.Null),
    nullable: all.includes(JsonType.Null),
  };
}

function pascalCase(name: string): string {
  return PASCAL_CASE.test(name)
    ? name
    : name
        .split(NOT_NAME)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join('');
}

const isFit = (name: string) =>
  PASCAL_CASE.test(name) && name.length <= FIXED_DOC_NAME_MAX;

function isPlainObject(schema: JsonObject): boolean {
  const { types } = typesOf(schema);
  return (
    isObject(own(schema, 'properties')) ||
    (types.length === 1 && types[0] === JsonType.Object)
  );
}

/** `components.schemas`: 공용 스키마가 될 것(객체 · enum)과, 쓰인 자리에 타입으로 들어갈 것을 가른다 */
export class OpenApiComponents {
  readonly source: JsonObject | undefined;
  private readonly context: OpenApiContext;
  /** 원래 이름 → 공용 스키마. 타입만 있는 컴포넌트는 null */
  private readonly shared: ReadonlyMap<string, SharedSchema | null>;
  /** `$ref` → 공용 스키마 이름 */
  private readonly names = new Map<string, string | undefined>();

  constructor(context: OpenApiContext) {
    this.context = context;
    const source = own(own(context.root, 'components'), 'schemas');
    this.source = isObject(source) ? source : undefined;
    this.shared = this.classify();
  }

  /** 공용 스키마가 되는 것들과 그 내용 */
  sharedSchemas(): { schema: SharedSchema; value: JsonObject }[] {
    return [...this.shared].flatMap(([original, schema]) => {
      const value = own(this.source, original);
      return schema !== null && isObject(value) ? [{ schema, value }] : [];
    });
  }

  /** `$ref`가 바로 가리키는 공용 스키마 이름 */
  sharedNameAt(ref: string | undefined): string | undefined {
    if (!ref?.startsWith(COMPONENT_SCHEMA)) {
      return undefined;
    }
    if (!this.names.has(ref)) {
      this.names.set(ref, this.findName(ref));
    }
    return this.names.get(ref);
  }

  private findName(ref: string): string | undefined {
    const [name, ...rest] = pointerTokens(ref).slice(COMPONENT_DEPTH);
    return name === undefined || rest.length > 0
      ? undefined
      : this.shared.get(name)?.name;
  }

  private classify(): Map<string, SharedSchema | null> {
    const taken = new Map<string, string>();
    const shared = new Map<string, SharedSchema | null>();
    for (const [original, value] of Object.entries(this.source ?? {})) {
      const kind = this.kindOf(value);
      if (kind === null) {
        this.context.note(OpenApiNoteKind.Alias, original);
        shared.set(original, null);
        continue;
      }
      const name = pascalCase(original);
      const same = taken.get(name);
      if (!isFit(name) || same !== undefined) {
        const place = same === undefined ? original : `${same}, ${original}`;
        throw new OpenApiRejected(OpenApiProblem.SchemaName, place);
      }
      if (name !== original) {
        this.context.note(OpenApiNoteKind.Renamed, `${original} → ${name}`);
      }
      taken.set(name, original);
      shared.set(original, { kind, name });
    }
    return shared;
  }

  private kindOf(value: unknown): ApiSchemaKind | null {
    if (!isObject(value) || refOf(value) !== undefined) {
      return null;
    }
    if (Array.isArray(own(value, 'enum'))) {
      return ApiSchemaKind.enum.enum;
    }
    return this.objectShape(value) === null ? null : ApiSchemaKind.enum.object;
  }

  /** `properties`와 `allOf`를 하나로 합친 객체. 객체로 볼 수 없으면 null */
  objectShape(value: unknown, depth = 0): ObjectShape | null {
    this.context.step();
    const schema = this.context.resolve(value);
    if (!isObject(schema) || depth > MAX_ALL_OF) {
      return null;
    }
    const parts = listOf(own(schema, 'allOf'));
    if (parts.length === 0 && !isPlainObject(schema)) {
      return null;
    }
    const merged = this.mergedParts(parts, depth);
    if (merged === null) {
      return null;
    }
    const properties = Object.entries(own(schema, 'properties') ?? {});
    const required = listOf(own(schema, 'required')).flatMap(
      (name) => textOf(name) ?? [],
    );
    return {
      properties: new Map([...merged.properties, ...properties]),
      required: new Set([...merged.required, ...required]),
      sources: [...merged.sources, schema],
    };
  }

  private mergedParts(
    parts: readonly unknown[],
    depth: number,
  ): ObjectShape | null {
    const properties = new Map<string, unknown>();
    const required = new Set<string>();
    const sources: JsonObject[] = [];
    for (const part of parts) {
      const shape = this.objectShape(part, depth + 1);
      if (shape === null) {
        return null;
      }
      shape.properties.forEach((each, name) => properties.set(name, each));
      shape.required.forEach((name) => required.add(name));
      sources.push(...shape.sources);
    }
    return { properties, required, sources };
  }
}
