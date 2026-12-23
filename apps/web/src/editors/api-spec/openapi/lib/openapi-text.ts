import type { Document, YAMLMap } from 'yaml';

/** 별칭(`*이름`)은 하나를 풀 때마다 문서를 훑어, 많으면 몇 분씩 걸린다. OpenAPI 파일에는 거의 쓰이지 않는다 */
const MAX_ALIASES = 100;
const JSON_FILE = /\.json$/i;

export const TextProblem = {
  Unreadable: 'unreadable',
  /** 풀기에 너무 크다 */
  TooLarge: 'too_large',
  /** 같은 이름의 키가 두 번. 어느 쪽이 맞는지 알 수 없어 받지 않는다 */
  DuplicateKey: 'duplicate_key',
} as const;
export type TextProblem = (typeof TextProblem)[keyof typeof TextProblem];

/** 파일의 글을 읽지 못했다. place는 겹친 키 */
export class OpenApiTextError extends Error {
  readonly problem: TextProblem;
  readonly place: string;

  constructor(problem: TextProblem, place = '') {
    super(`OpenAPI 파일을 읽지 못함: ${problem} ${place}`);
    this.name = 'OpenApiTextError';
    this.problem = problem;
    this.place = place;
  }
}

type Yaml = typeof import('yaml');

/** 라이브러리의 겹친 키 검사는 키 수의 제곱만큼 걸려 끄고, 여기서 한 번에 본다 */
function rejectDuplicates(yaml: Yaml, map: YAMLMap): void {
  const seen = new Set<string>();
  for (const { key } of map.items) {
    const name = String(yaml.isScalar(key) ? key.value : key);
    if (seen.has(name)) {
      throw new OpenApiTextError(TextProblem.DuplicateKey, name);
    }
    seen.add(name);
  }
}

/** 값을 풀기 전에 막는다: 지나치게 많은 별칭, 맵 · 목록을 키로 쓴 것(겹치면 1KB로도 몇 초씩 걸린다), 겹친 키 */
function rejectBadNodes(yaml: Yaml, document: Document): void {
  let aliases = 0;
  yaml.visit(document, {
    Alias: () => {
      aliases += 1;
      if (aliases > MAX_ALIASES) {
        throw new OpenApiTextError(TextProblem.TooLarge);
      }
    },
    Map: (_, map) => {
      if (!map.items.every(({ key }) => yaml.isScalar(key))) {
        throw new OpenApiTextError(TextProblem.Unreadable);
      }
      rejectDuplicates(yaml, map);
    },
  });
}

/** YAML 라이브러리는 YAML 파일을 고를 때만 받는다 */
async function parseYaml(text: string): Promise<unknown> {
  const yaml = await import('yaml');
  const document = yaml.parseDocument(text, {
    uniqueKeys: false,
    merge: true,
    prettyErrors: false,
    logLevel: 'error',
  });
  if (document.errors.length > 0) {
    throw new OpenApiTextError(TextProblem.Unreadable);
  }
  rejectBadNodes(yaml, document);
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
    throw new OpenApiTextError(TextProblem.Unreadable);
  }
  try {
    return await parseYaml(text);
  } catch (cause) {
    if (cause instanceof OpenApiTextError) {
      throw cause;
    }
    // yaml은 별칭이 지나치면 ReferenceError로 알린다
    throw new OpenApiTextError(
      cause instanceof ReferenceError
        ? TextProblem.TooLarge
        : TextProblem.Unreadable,
    );
  }
}

/** 내보낼 YAML 글. 별칭 없이, 긴 줄도 나누지 않는다 */
export async function yamlText(value: unknown): Promise<string> {
  const { stringify } = await import('yaml');
  return stringify(value, { aliasDuplicateObjects: false, lineWidth: 0 });
}
