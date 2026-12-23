import {
  type OpenApiNote,
  OpenApiProblem,
  readOpenApi,
  type planApiImport,
} from '@polaris/doc-model';
import {
  OpenApiTextError,
  parseOpenApiText,
  TextProblem,
} from '@/editors/api-spec/openapi/lib/openapi-text';

export const OPENAPI_ACCEPT = '.json,.yaml,.yml';
const MAX_MEBIBYTES = 2;
const BYTES_PER_MEBIBYTE = 1_048_576;
export const OPENAPI_MAX_BYTES = MAX_MEBIBYTES * BYTES_PER_MEBIBYTE;

const TOO_LARGE = `파일이 너무 큽니다. ${MAX_MEBIBYTES}MB 아래로 나눠 가져와 주세요.`;
const TEXT_PROBLEM: Readonly<Record<TextProblem, (place: string) => string>> = {
  unreadable: () => 'JSON · YAML로 읽을 수 없는 파일입니다.',
  too_large: () => TOO_LARGE,
  duplicate_key: (place) =>
    `같은 이름이 한자리에 두 번 있습니다: ${place}. 하나만 남겨 주세요.`,
};

/** 받지 않는 이유. place는 문제가 된 버전 · 참조 · 이름 */
const PROBLEM_TEXT: Readonly<
  Record<OpenApiProblem, (place: string) => string>
> = {
  not_openapi: () => 'OpenAPI 파일이 아닙니다.',
  version: (place) =>
    `OpenAPI 3.1 파일만 가져올 수 있습니다(이 파일은 ${place}).`,
  external_ref: (place) =>
    `파일 밖을 가리키는 $ref가 있어 가져올 수 없습니다: ${place}. 한 파일로 묶어 주세요.`,
  missing_ref: (place) => `$ref가 가리키는 것이 파일에 없습니다: ${place}`,
  ref_loop: (place) => `$ref가 서로만 가리켜 끝나지 않습니다: ${place}`,
  too_large: () => TOO_LARGE,
  nul_text: (place) =>
    `저장할 수 없는 글자(NUL)가 있습니다: ${place}. 지우고 다시 골라 주세요.`,
  too_deep: () => '너무 깊이 겹쳐 있어 가져올 수 없습니다.',
  schema_name: (place) =>
    `공용 스키마 이름으로 쓸 수 없거나 서로 겹칩니다: ${place}. 영문으로 바꿔 주세요.`,
};

const MAX_PLACE = 80;
const short = (place: string) =>
  place.length > MAX_PLACE ? `${place.slice(0, MAX_PLACE)}…` : place;

export type ApiSpecDraft = Parameters<typeof planApiImport>[1];

export interface PickedOpenApi {
  readonly fileName: string;
  readonly draft: ApiSpecDraft;
  readonly notes: readonly OpenApiNote[];
}

/** 고른 파일을 읽은 것, 또는 받지 않는 이유 */
export type OpenApiPick =
  { readonly picked: PickedOpenApi } | { readonly message: string };

async function parsed(file: File): Promise<unknown> {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(
    await file.arrayBuffer(),
  );
  return parseOpenApiText(text, file.name);
}

/** 파일을 읽는다(CM-9). 크기부터 막고, 문서는 건드리지 않으며, 파일이 가리키는 주소로 요청하지 않는다 */
export async function pickOpenApi(file: File): Promise<OpenApiPick> {
  if (file.size > OPENAPI_MAX_BYTES) {
    return { message: TOO_LARGE };
  }
  let root: unknown;
  try {
    root = await parsed(file);
  } catch (cause) {
    const { problem, place } =
      cause instanceof OpenApiTextError
        ? cause
        : { problem: TextProblem.Unreadable, place: '' };
    return { message: TEXT_PROBLEM[problem](short(place)) };
  }
  const read = readOpenApi(root);
  return read.ok
    ? {
        picked: { fileName: file.name, draft: read.draft, notes: read.notes },
      }
    : { message: PROBLEM_TEXT[read.problem](short(read.place)) };
}
