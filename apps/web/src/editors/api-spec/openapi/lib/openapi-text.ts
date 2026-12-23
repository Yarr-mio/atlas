import type { Document } from 'yaml';

/** 별칭(`*이름`)은 하나를 풀 때마다 문서를 훑어, 많으면 몇 분씩 걸린다. OpenAPI 파일에는 거의 쓰이지 않는다 */
const MAX_ALIASES = 100;
const JSON_FILE = /\.json$/i;

/** 파일의 글을 읽지 못했다. tooLarge는 풀기에 너무 큰 것 */
export class OpenApiTextError extends Error {
  readonly tooLarge: boolean;

  constructor(tooLarge: boolean) {
    super('OpenAPI 파일을 읽지 못함');
    this.name = 'OpenApiTextError';
    this.tooLarge = tooLarge;
  }
}

type Yaml = typeof import('yaml');

/** 값을 풀기 전에 막는다: 별칭이 지나치게 많은 것, 맵 · 목록을 키로 쓴 것(겹치면 1KB로도 몇 초씩 걸린다) */
function rejectCostly({ visit, isScalar }: Yaml, document: Document): void {
  let aliases = 0;
  visit(document, {
    Alias: () => {
      aliases += 1;
      if (aliases > MAX_ALIASES) {
        throw new OpenApiTextError(true);
      }
    },
    Pair: (_, { key }) => {
      if (!isScalar(key)) {
        throw new OpenApiTextError(false);
      }
    },
  });
}

/** YAML 라이브러리는 YAML 파일을 고를 때만 받는다 */
async function parseYaml(text: string): Promise<unknown> {
  const yaml = await import('yaml');
  // 같은 이름의 키 검사는 키 수의 제곱만큼 걸려 끈다. JSON처럼 뒤에 나온 것이 남는다
  const document = yaml.parseDocument(text, {
    uniqueKeys: false,
    merge: true,
    prettyErrors: false,
    logLevel: 'error',
  });
  if (document.errors.length > 0) {
    throw new OpenApiTextError(false);
  }
  rejectCostly(yaml, document);
  return document.toJS({ maxAliasCount: MAX_ALIASES });
}

function parseJson(text: string): { value: unknown } | undefined {
  try {
    return { value: JSON.parse(text) };
  } catch {
    return undefined;
  }
}

/** JSON · YAML 글 → 값. JSON이 아니면 YAML로 읽는다(`.json` 파일은 JSON으로만) */
export async function parseOpenApiText(
  text: string,
  fileName: string,
): Promise<unknown> {
  const json = parseJson(text);
  if (json) {
    return json.value;
  }
  if (JSON_FILE.test(fileName)) {
    throw new OpenApiTextError(false);
  }
  try {
    return await parseYaml(text);
  } catch (cause) {
    // yaml은 별칭이 지나치면 ReferenceError로 알린다
    const tooLarge =
      cause instanceof OpenApiTextError
        ? cause.tooLarge
        : cause instanceof ReferenceError;
    throw new OpenApiTextError(tooLarge);
  }
}

/** 내보낼 YAML 글. 별칭 없이, 긴 줄도 나누지 않는다 */
export async function yamlText(value: unknown): Promise<string> {
  const { stringify } = await import('yaml');
  return stringify(value, { aliasDuplicateObjects: false, lineWidth: 0 });
}
