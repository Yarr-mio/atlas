import type { CST, Document, Pair, YAMLMap } from 'yaml';

/** 별칭(`*이름`)은 하나를 풀 때마다 문서를 훑어, 많으면 몇 분씩 걸린다. OpenAPI 파일에는 거의 쓰이지 않는다 */
const MAX_ALIASES = 100;
/** 합치기(`<<`)가 베낄 수 있는 칸의 상한(합치는 수 × 파일의 칸 수) */
const MAX_MERGED = 1_000_000;
const MERGE_KEY = '<<';
const ERROR_TOKEN = 'error';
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

const unreadable = () => new OpenApiTextError(TextProblem.Unreadable);

/** 키의 글. 라이브러리는 합치기 키(`<<`)를 기호로 바꿔 둔다 */
function keyText(yaml: Yaml, key: unknown): string {
  const value = yaml.isScalar(key) ? key.value : key;
  return typeof value === 'symbol' ? (value.description ?? '') : String(value);
}

/** 라이브러리의 겹친 키 검사는 키 수의 제곱만큼 걸려 끄고, 여기서 한 번에 본다 */
function rejectDuplicates(yaml: Yaml, map: YAMLMap): void {
  const seen = new Set<string>();
  for (const { key } of map.items) {
    const name = keyText(yaml, key);
    if (seen.has(name)) {
      throw new OpenApiTextError(TextProblem.DuplicateKey, name);
    }
    seen.add(name);
  }
}

/** 그 칸이 합치는 맵의 수 */
function mergesOf(yaml: Yaml, { key, value }: Pair): number {
  if (keyText(yaml, key) !== MERGE_KEY) {
    return 0;
  }
  return yaml.isSeq(value) ? value.items.length : 1;
}

/** 값을 풀기 전에 막는다: 지나치게 많은 별칭 · 합치기, 맵 · 목록을 키로 쓴 것(겹치면 1KB로도 몇 초씩 걸린다), 겹친 키 */
function rejectBadNodes(yaml: Yaml, document: Document): void {
  let aliases = 0;
  let merges = 0;
  let pairs = 0;
  yaml.visit(document, {
    Alias: () => {
      aliases += 1;
      if (aliases > MAX_ALIASES) {
        throw new OpenApiTextError(TextProblem.TooLarge);
      }
    },
    Map: (_, map) => {
      if (!map.items.every(({ key }) => yaml.isScalar(key))) {
        throw unreadable();
      }
      rejectDuplicates(yaml, map);
    },
    Pair: (_, pair) => {
      pairs += 1;
      merges += mergesOf(yaml, pair);
    },
  });
  if (merges * pairs > MAX_MERGED) {
    throw new OpenApiTextError(TextProblem.TooLarge);
  }
}

function* validTokens(tokens: Iterable<CST.Token>): Generator<CST.Token> {
  for (const token of tokens) {
    if (token.type === ERROR_TOKEN) {
      throw unreadable();
    }
    yield token;
  }
}

/**
 * YAML 글 → 문서 하나. 첫 오류에서 멈춘다: 라이브러리는 오류를 끝까지 모아, 틀린 글자가 많은 2MB 파일에 10초 넘게 걸린다.
 * `!!omap` 같은 태그도 풀지 않는다(키 수의 제곱만큼 걸린다). 태그가 없는 것처럼 읽는다
 */
function composeYaml(yaml: Yaml, text: string): Document {
  const onError = (
    _source: unknown,
    _code: string,
    _message: string,
    warning?: boolean,
  ) => {
    if (warning !== true) {
      throw unreadable();
    }
  };
  const composer = new yaml.Composer({
    uniqueKeys: false,
    merge: true,
    resolveKnownTags: false,
    // 정하지 않으면 `%YAML 1.1`이 적힌 파일에서 태그가 다시 풀린다
    schema: 'core',
  });
  Object.defineProperty(composer, 'onError', { value: onError });
  const [document, ...others] = composer.compose(
    validTokens(new yaml.Parser().parse(text)),
    true,
    text.length,
  );
  const isOne = document !== undefined && others.length === 0;
  if (!isOne || document.errors.length > 0) {
    throw unreadable();
  }
  return document;
}

/** YAML 라이브러리는 YAML 파일을 고를 때만 받는다 */
async function parseYaml(text: string): Promise<unknown> {
  const yaml = await import('yaml');
  const document = composeYaml(yaml, text);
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
