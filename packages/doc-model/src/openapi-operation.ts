import {
  ApiAuth,
  ApiItemType,
  ApiMethod,
  ApiParamIn,
  ApiStatus,
  EndpointCells,
  FIXED_DOC_NAME_MAX,
  IdentifierName,
  REPOSITORY_ALIAS_MAX,
  SetCellPrefix,
} from '@polaris/schema';
import { paramKey, type SpecNode } from './api-spec-nodes.ts';
import { apiEndpointName } from './api-spec-view.ts';
import {
  isObject,
  type JsonObject,
  listOf,
  type OpenApiContext,
  OpenApiNoteKind,
  own,
  textOf,
} from './openapi-context.ts';
import {
  mediaOf,
  type OpenApiInput,
  readRequest,
  readResponse,
} from './openapi-body.ts';
import { ReadKeys } from './openapi-keys.ts';
import { Extension } from './openapi-types.ts';

/** 매개변수 하나. 쿠키 · 담을 수 없는 이름이면 null */
function readParam(
  value: unknown,
  { context, schemas }: OpenApiInput,
  place: string,
): SpecNode | null {
  const param = context.resolve(value);
  const name = textOf(own(param, 'name')) ?? '';
  const where = ApiParamIn.safeParse(own(param, 'in'));
  const at = `${place} · ${name}`;
  if (!where.success || IdentifierName.safeParse(name).data !== name) {
    context.note(OpenApiNoteKind.Param, at);
    return null;
  }
  const media = mediaOf(own(param, 'content'), context, at)?.media;
  const schema = own(param, 'schema') ?? own(media, 'schema');
  const { dataType, ref } = schemas.types.read(schema, at);
  const description = schemas.text(
    own(value, 'description') ?? own(param, 'description'),
    at,
  );
  context.unread(param, ReadKeys.param, at);
  schemas.types.skipDescription(schema, at);
  context.countItem(name, dataType, description);
  return {
    type: ApiItemType.enum.param,
    key: paramKey(where.data, name),
    cells: {
      in: where.data,
      name,
      dataType: ref ?? dataType,
      required:
        (own(param, Extension.Required) ?? own(param, 'required')) === true,
      description,
    },
  };
}

/** 파일의 `security`가 말하는 인증. 파일에 인증이 아예 없으면 말하지 않은 것으로 본다 */
function readAuth(
  operation: JsonObject,
  context: OpenApiContext,
  place: string,
): ApiAuth | undefined {
  const { root } = context;
  const security = own(operation, 'security') ?? own(root, 'security');
  // 파일 전체의 인증은 엔드포인트마다 다시 읽는다
  context.charge(security);
  if (security === undefined) {
    const schemes = own(own(root, 'components'), 'securitySchemes');
    return schemes === undefined ? undefined : ApiAuth.enum.none;
  }
  const names = listOf(security).map((each) =>
    Object.keys(isObject(each) ? each : {}),
  );
  const scopes = listOf(security).flatMap((each) =>
    Object.values(isObject(each) ? each : {}).flatMap(listOf),
  );
  if (names.length > 1 || names.flat().length > 1 || scopes.length > 0) {
    context.note(OpenApiNoteKind.Auth, place);
  }
  if (names.length === 0 || names.some((each) => each.length === 0)) {
    return ApiAuth.enum.none;
  }
  return names.flat().includes(ApiAuth.enum.admin)
    ? ApiAuth.enum.admin
    : ApiAuth.enum.user;
}

function readStatus(operation: JsonObject): ApiStatus | undefined {
  return own(operation, 'deprecated') === true
    ? ApiStatus.enum.deprecated
    : ApiStatus.safeParse(own(operation, Extension.Status)).data;
}

function readTags(
  operation: JsonObject,
  context: OpenApiContext,
  place: string,
): string[] | undefined {
  const tags = own(operation, 'tags');
  if (!Array.isArray(tags)) {
    return context.absent([]);
  }
  const names = tags.map((tag) => String(tag).trim());
  const fit = names.filter(
    (name) => name !== '' && name.length <= FIXED_DOC_NAME_MAX,
  );
  if (fit.length < names.length) {
    context.note(OpenApiNoteKind.Tag, place);
  }
  return [...new Set(fit)];
}

function readErrors(
  operation: JsonObject,
  context: OpenApiContext,
): string[] | undefined {
  const errors = own(operation, Extension.Errors);
  return Array.isArray(errors)
    ? errors.flatMap((code) => textOf(code) ?? [])
    : context.absent([]);
}

function readRepo(
  operation: JsonObject,
  context: OpenApiContext,
  place: string,
): string | null | undefined {
  const alias = textOf(own(operation, Extension.Repo))?.trim();
  if (alias !== undefined && alias.length > REPOSITORY_ALIAS_MAX) {
    context.note(OpenApiNoteKind.Unsupported, `${place} · ${Extension.Repo}`);
  }
  return alias === undefined || alias.length > REPOSITORY_ALIAS_MAX
    ? context.absent(null)
    : alias;
}

/** 한 목록의 매개변수. 같은 것이 또 나오면 뒤의 것을 쓰고 알린다 */
function readParams(
  list: unknown,
  input: OpenApiInput,
  place: string,
): Map<string, SpecNode> {
  const params = new Map<string, SpecNode>();
  for (const each of listOf(list)) {
    const node = readParam(each, input, place);
    if (node !== null) {
      if (params.has(node.key)) {
        const name = String(node.cells['name']);
        input.context.note(OpenApiNoteKind.Param, `${place} · ${name}`);
      }
      params.set(node.key, node);
    }
  }
  return params;
}

/** 고른 태그 · 에러 코드. 값마다 문서의 칸 하나라 항목처럼 센다 */
function membersOf(
  operation: JsonObject,
  context: OpenApiContext,
  place: string,
): NonNullable<SpecNode['members']> {
  const tags = readTags(operation, context, place);
  const errors = readErrors(operation, context);
  for (const member of [...(tags ?? []), ...(errors ?? [])]) {
    context.countItem(member);
  }
  return {
    ...(tags ? { [SetCellPrefix.Tag]: tags } : {}),
    ...(errors ? { [SetCellPrefix.Error]: errors } : {}),
  };
}

function readOperation(
  { method, path }: Pick<EndpointCells, 'method' | 'path'>,
  { operation, shared }: { operation: JsonObject; shared: unknown },
  input: OpenApiInput,
): SpecNode {
  const { context, schemas } = input;
  const place = apiEndpointName({ method, path });
  const { body, contentType, example } = readRequest(operation, input, place);
  const responses = own(operation, 'responses');
  const summary = schemas.text(own(operation, 'summary'), place);
  const description = schemas.text(own(operation, 'description'), place);
  context.unread(operation, ReadKeys.operation, place);
  context.countItem(path, summary, description, example);
  return {
    type: ApiItemType.enum.endpoint,
    key: place,
    cells: {
      method,
      path,
      summary,
      description,
      repoAlias: readRepo(operation, context, place),
      status: readStatus(operation),
      auth: readAuth(operation, context, place),
      requestContentType: contentType,
      requestSchema: body.schema,
      requestList: body.list,
      requestExample: example,
    },
    members: membersOf(operation, context, place),
    children: {
      // 경로에 적은 매개변수에 메서드의 것을 덮는다(OpenAPI 규칙)
      param: [
        ...new Map([
          ...readParams(shared, input, place),
          ...readParams(own(operation, 'parameters'), input, place),
        ]).values(),
      ],
      ...(isObject(responses) || context.exact
        ? {
            response: Object.entries(responses ?? {}).flatMap(
              ([key, value]) => readResponse(key, value, input, place) ?? [],
            ),
          }
        : {}),
      ...(body.fields ? { field: body.fields } : {}),
    },
  };
}

/** OpenAPI에는 있지만 우리 문서가 받지 않는 메서드 */
const OTHER_METHOD = 'trace';
const PATH_ITEM_KEYS: ReadonlySet<string> = new Set([
  ...ReadKeys.pathItem,
  OTHER_METHOD,
]);

/** `paths`의 엔드포인트들. paths가 없으면 undefined */
export function readEndpoints(input: OpenApiInput): SpecNode[] | undefined {
  const { context } = input;
  const paths = own(context.root, 'paths');
  if (!isObject(paths)) {
    return context.absent([]);
  }
  return Object.entries(paths).flatMap(([path, value]) => {
    const item = context.resolve(value);
    context.unread(item, PATH_ITEM_KEYS, path);
    return Object.entries(isObject(item) ? item : {}).flatMap(
      ([key, operation]) => {
        const method = ApiMethod.safeParse(key).data;
        if (method === undefined && key !== OTHER_METHOD) {
          return [];
        }
        const isPath = EndpointCells.shape.path.safeParse(path).data === path;
        if (method === undefined || !isPath || !isObject(operation)) {
          context.note(
            OpenApiNoteKind.Endpoint,
            `${key.toUpperCase()} ${path}`,
          );
          return [];
        }
        const shared = own(item, 'parameters');
        return [readOperation({ method, path }, { operation, shared }, input)];
      },
    );
  });
}
