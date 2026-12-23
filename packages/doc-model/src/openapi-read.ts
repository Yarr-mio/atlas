import { ApiItemType, ErrorCodeCells } from '@polaris/schema';
import type { SpecNode, SpecNodes } from './api-spec-nodes.ts';
import {
  isObject,
  OpenApiContext,
  type OpenApiNote,
  OpenApiNoteKind,
  OpenApiProblem,
  OpenApiRejected,
  own,
  textOf,
} from './openapi-context.ts';
import { readEndpoints } from './openapi-operation.ts';
import { OpenApiSchemas } from './openapi-schema.ts';
import { ReadKeys } from './openapi-keys.ts';
import { Extension } from './openapi-types.ts';

const SUPPORTED_VERSION = /^3\.1(?:\.|$)/;

export type OpenApiRead =
  | {
      readonly ok: true;
      readonly draft: SpecNodes;
      /** 담지 못했거나 바꿔 담은 것 */
      readonly notes: readonly OpenApiNote[];
    }
  | {
      readonly ok: false;
      readonly problem: OpenApiProblem;
      /** 문제가 된 `$ref` · 이름 · 버전 */
      readonly place: string;
    };

function readErrorCodes(
  context: OpenApiContext,
  schemas: OpenApiSchemas,
): SpecNode[] | undefined {
  const source = own(own(context.root, 'components'), Extension.ErrorCodes);
  if (!isObject(source)) {
    return context.absent([]);
  }
  return Object.entries(source).flatMap(([code, value]) => {
    const httpStatus = own(value, 'httpStatus');
    if (!ErrorCodeCells.safeParse({ code, httpStatus }).success) {
      context.note(OpenApiNoteKind.Unsupported, code);
      return [];
    }
    const message = schemas.text(own(value, 'message'), code);
    const handling = schemas.text(own(value, 'handling'), code);
    context.unread(value, ReadKeys.errorCode, code);
    context.countItem(code, message, handling);
    return [
      {
        type: ApiItemType.enum.error_code,
        key: code,
        cells: { code, httpStatus: httpStatus as number, message, handling },
      },
    ];
  });
}

/** 엔드포인트 · 스키마 밖의 읽지 않은 칸(서버 · 웹훅 · 인증 방식) */
function noteUnreadTop(context: OpenApiContext): void {
  const { root } = context;
  const components = own(root, 'components');
  context.unread(root, ReadKeys.root, '파일');
  context.unread(own(root, 'info'), ReadKeys.info, 'info');
  context.unread(components, ReadKeys.components, 'components');
  context.unread(
    own(components, 'securitySchemes'),
    ReadKeys.securitySchemes,
    'securitySchemes',
  );
}

function readDraft(root: unknown): OpenApiRead {
  const version = textOf(own(root, 'openapi')) ?? textOf(own(root, 'swagger'));
  if (!isObject(root) || version === undefined) {
    throw new OpenApiRejected(OpenApiProblem.NotOpenApi);
  }
  if (!SUPPORTED_VERSION.test(version)) {
    throw new OpenApiRejected(OpenApiProblem.Version, version);
  }
  const exact = own(root, Extension.Format) !== undefined;
  const context = new OpenApiContext(root, exact);
  const schemas = new OpenApiSchemas(context);
  const nodes = {
    endpoint: readEndpoints({ context, schemas }),
    schema: schemas.nodes(),
    error_code: readErrorCodes(context, schemas),
  };
  noteUnreadTop(context);
  const { endpoint, schema, error_code } = nodes;
  return {
    ok: true,
    draft: {
      ...(endpoint ? { endpoint } : {}),
      ...(schema ? { schema } : {}),
      ...(error_code ? { error_code } : {}),
    },
    notes: context.notes(),
  };
}

/**
 * OpenAPI 3.1 문서(JSON · YAML을 읽은 값) → 가져올 명세(CM-9). 밖에서 온 파일이라 크기 · 깊이 · 순환을 막고,
 * 파일이 가리키는 주소로는 요청하지 않는다. 파일이 말하지 않은 칸은 비워 두어 문서의 값이 남는다
 */
export function readOpenApi(root: unknown): OpenApiRead {
  try {
    return readDraft(root);
  } catch (cause) {
    if (cause instanceof OpenApiRejected) {
      return { ok: false, problem: cause.problem, place: cause.place };
    }
    if (cause instanceof RangeError) {
      return { ok: false, problem: OpenApiProblem.TooDeep, place: '' };
    }
    throw cause;
  }
}
