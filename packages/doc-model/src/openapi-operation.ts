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
import { Extension } from './openapi-types.ts';

const IGNORED_KEYS = ['callbacks', 'servers'] as const;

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
  const { dataType, ref } = schemas.types.read(
    own(param, 'schema') ?? own(media, 'schema'),
    at,
  );
  const description = schemas.text(own(param, 'description'), at);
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
  { root }: OpenApiContext,
): ApiAuth | undefined {
  const security = own(operation, 'security') ?? own(root, 'security');
  if (security === undefined) {
    const schemes = own(own(root, 'components'), 'securitySchemes');
    return schemes === undefined ? undefined : ApiAuth.enum.none;
  }
  const names = listOf(security).map((each) =>
    Object.keys(isObject(each) ? each : {}),
  );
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
): string | null | undefined {
  const alias = textOf(own(operation, Extension.Repo))?.trim();
  return alias === undefined || alias.length > REPOSITORY_ALIAS_MAX
    ? context.absent(null)
    : alias;
}

/** 경로에 적은 매개변수에 메서드의 것을 덮는다(OpenAPI 규칙) */
function readParams(
  lists: readonly unknown[],
  input: OpenApiInput,
  place: string,
): SpecNode[] {
  const params = new Map<string, SpecNode>();
  for (const each of lists.flatMap(listOf)) {
    const node = readParam(each, input, place);
    if (node !== null) {
      params.set(node.key, node);
    }
  }
  return [...params.values()];
}

function membersOf(
  operation: JsonObject,
  context: OpenApiContext,
  place: string,
): NonNullable<SpecNode['members']> {
  const tags = readTags(operation, context, place);
  const errors = readErrors(operation, context);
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
  if (IGNORED_KEYS.some((key) => own(operation, key) !== undefined)) {
    context.note(OpenApiNoteKind.Unsupported, place);
  }
  context.countItem(path, summary, description, example);
  return {
    type: ApiItemType.enum.endpoint,
    key: place,
    cells: {
      method,
      path,
      summary,
      description,
      repoAlias: readRepo(operation, context),
      status: readStatus(operation),
      auth: readAuth(operation, context),
      requestContentType: contentType,
      requestSchema: body.schema,
      requestList: body.list,
      requestExample: example,
    },
    members: membersOf(operation, context, place),
    children: {
      param: readParams([shared, own(operation, 'parameters')], input, place),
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

/** 메서드가 아닌 경로 항목의 칸 */
const PATH_KEYS: ReadonlySet<string> = new Set([
  'parameters',
  'summary',
  'description',
  'servers',
]);
const EXTENSION = 'x-';

/** `paths`의 엔드포인트들. paths가 없으면 undefined */
export function readEndpoints(input: OpenApiInput): SpecNode[] | undefined {
  const { context } = input;
  const paths = own(context.root, 'paths');
  if (!isObject(paths)) {
    return context.absent([]);
  }
  return Object.entries(paths).flatMap(([path, value]) => {
    const item = context.resolve(value);
    return Object.entries(isObject(item) ? item : {}).flatMap(
      ([key, operation]) => {
        if (PATH_KEYS.has(key) || key.startsWith(EXTENSION)) {
          return [];
        }
        const method = ApiMethod.safeParse(key).data;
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
