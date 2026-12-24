/** OpenAPI 문서(JSON · YAML을 읽은 값)를 다루는 공통 부분: 거부 · 안내 · 읽은 양 · `$ref` 풀기 */

export type JsonObject = Readonly<Record<string, unknown>>;

/** 파일을 받지 않는 이유 */
export const OpenApiProblem = {
  /** OpenAPI 문서가 아니다 */
  NotOpenApi: 'not_openapi',
  /** 3.1이 아니다. place에 파일의 버전 */
  Version: 'version',
  /** 밖을 가리키는 `$ref`. 따라가지 않고 거부한다 */
  ExternalRef: 'external_ref',
  /** 파일 안에 없는 `$ref` */
  MissingRef: 'missing_ref',
  /** 서로만 가리켜 끝나지 않는 `$ref` */
  RefLoop: 'ref_loop',
  TooLarge: 'too_large',
  TooDeep: 'too_deep',
  /** 저장할 수 없는 글자(NUL). place는 그 앞뒤 글 */
  NulText: 'nul_text',
  /** 공용 스키마 이름으로 바꿀 수 없거나, 바꾸면 겹친다 */
  SchemaName: 'schema_name',
} as const;
export type OpenApiProblem =
  (typeof OpenApiProblem)[keyof typeof OpenApiProblem];

/** 파일에는 있지만 API 명세에 담지 못했거나 바꿔 담은 것 */
export const OpenApiNoteKind = {
  Endpoint: 'endpoint',
  Param: 'param',
  Response: 'response',
  ResponseText: 'response_text',
  Header: 'header',
  Field: 'field',
  MediaType: 'media_type',
  Constraint: 'constraint',
  Nested: 'nested',
  Alias: 'alias',
  Renamed: 'renamed',
  Truncated: 'truncated',
  Example: 'example',
  Tag: 'tag',
  /** 인증 방식 여럿 · 권한 범위 */
  Auth: 'auth',
  /** 읽을 수 없는 값(모양이 다르거나 칸에 맞지 않음) */
  Unsupported: 'unsupported',
  /** 읽지 않는 칸. places는 칸 이름마다 하나: `operationId (GET /a 등 3곳)` */
  Unread: 'unread',
} as const;
export type OpenApiNoteKind =
  (typeof OpenApiNoteKind)[keyof typeof OpenApiNoteKind];

export interface OpenApiNote {
  readonly kind: OpenApiNoteKind;
  readonly count: number;
  /** 어디인지. 아주 많으면 앞의 것만 */
  readonly places: readonly string[];
}

export class OpenApiRejected extends Error {
  readonly problem: OpenApiProblem;
  readonly place: string;

  constructor(problem: OpenApiProblem, place = '') {
    super(`${problem} ${place}`);
    this.name = 'OpenApiRejected';
    this.problem = problem;
    this.place = place;
  }
}

/** 파일 전체의 무게(값 하나가 1). YAML 별칭은 펼친 만큼 세므로 별칭 폭탄도 여기서 걸린다 */
const MAX_WEIGHT = 300_000;
/** 긴 글은 이만큼마다 1을 더 센다 */
const TEXT_PER_WEIGHT = 100;
const MAX_DEPTH = 100;
/** 읽는 양: `$ref`를 따라갈 때마다 가리키는 것의 무게를 더한다. 큰 정의를 되풀이해 펴는 파일을 막는다 */
const MAX_STEPS = 300_000;
/** 문서에 쓸 글자. 한 번에 보내는 변경이 협업 서버의 메시지 상한(16MiB)을 넘지 않게 한다 */
const MAX_TEXT = 2_000_000;
const MAX_ITEMS = 20_000;
const MAX_REF_HOPS = 32;
const NOTE_PLACES = 200;
const NOTE_PLACE_MAX = 200;
const NUL = '\0';
/** 거부할 때 보여 줄 NUL 앞뒤 글자 수 */
const AROUND_NUL = 20;

const REF = '$ref';
const LOCAL_REF = '#/';
/** 값이 그대로 자료라 안의 `$ref`가 참조가 아닌 자리 */
const DATA_KEYS: ReadonlySet<string> = new Set([
  'example',
  'examples',
  'default',
  'const',
  'enum',
]);

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const listOf = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : [];

/** 그 객체가 직접 가진 값만 읽는다(`constructor` 같은 물려받은 이름을 값으로 보지 않는다) */
export function own(value: unknown, key: string): unknown {
  return isObject(value) && Object.hasOwn(value, key) ? value[key] : undefined;
}

export function textOf(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export const refOf = (value: unknown): string | undefined =>
  textOf(own(value, REF));

const brief = (place: string) =>
  place.length > NOTE_PLACE_MAX ? `${place.slice(0, NOTE_PLACE_MAX)}…` : place;

interface Visit {
  readonly key: string;
  readonly value: unknown;
  readonly depth: number;
  /** 예시 같은 자료 안 */
  readonly data: boolean;
}

const textWeight = (text: string) => Math.floor(text.length / TEXT_PER_WEIGHT);

const weightOf = ({ key, value }: Pick<Visit, 'key' | 'value'>) =>
  1 + textWeight(key) + (typeof value === 'string' ? textWeight(value) : 0);

function childVisits({ value, depth, data }: Visit): Visit[] {
  return typeof value === 'object' && value !== null
    ? Object.entries(value).map(([key, child]: [string, unknown]) => ({
        key,
        value: child,
        depth: depth + 1,
        data: data || DATA_KEYS.has(key),
      }))
    : [];
}

/** NUL은 Postgres가 받지 않아, 문서에 들어가면 그 문서가 더는 저장되지 않는다 */
function rejectNul(text: unknown): void {
  const at = typeof text === 'string' ? text.indexOf(NUL) : -1;
  if (typeof text === 'string' && at >= 0) {
    const around = text.slice(Math.max(0, at - AROUND_NUL), at + AROUND_NUL);
    const place = around.replaceAll(NUL, '␀');
    throw new OpenApiRejected(OpenApiProblem.NulText, place);
  }
}

/**
 * 읽기 전에 파일 전체를 한 번 훑는다: 값이 너무 많거나 깊으면(YAML 별칭이 자기를 가리키는 것 포함) 거부하고,
 * 밖을 가리키는 `$ref`나 NUL 글자가 있으면 거부한다. 재귀 없이 돌아 깊은 파일에도 스택이 넘치지 않는다
 */
function inspect(root: unknown): void {
  const stack: Visit[] = [{ key: '', value: root, depth: 0, data: false }];
  let weight = 0;
  for (let visit = stack.pop(); visit !== undefined; visit = stack.pop()) {
    if (visit.depth > MAX_DEPTH) {
      throw new OpenApiRejected(OpenApiProblem.TooDeep);
    }
    const ref = visit.data ? undefined : refOf(visit.value);
    if (ref !== undefined && !ref.startsWith('#')) {
      throw new OpenApiRejected(OpenApiProblem.ExternalRef, ref);
    }
    rejectNul(visit.key);
    rejectNul(visit.value);
    for (const child of childVisits(visit)) {
      stack.push(child);
    }
    weight += weightOf(visit);
    if (weight + stack.length > MAX_WEIGHT) {
      throw new OpenApiRejected(OpenApiProblem.TooLarge);
    }
  }
}

/** `#/a/b~1c` → [`a`, `b/c`] */
export function pointerTokens(ref: string): string[] {
  try {
    return ref
      .slice(LOCAL_REF.length)
      .split('/')
      .map((token) =>
        decodeURIComponent(token).replaceAll('~1', '/').replaceAll('~0', '~'),
      );
  } catch {
    throw new OpenApiRejected(OpenApiProblem.MissingRef, ref);
  }
}

/** 파일 하나를 읽는 동안의 상태 */
export class OpenApiContext {
  readonly root: JsonObject;
  /** 우리가 내보낸 파일. 없는 칸은 "말하지 않음"이 아니라 "비어 있음"이다 */
  readonly exact: boolean;
  private readonly noted = new Map<OpenApiNoteKind, Set<string>>();
  /** 읽지 않은 칸 이름 → 나온 자리 */
  private readonly skipped = new Map<string, Set<string>>();
  /** `$ref` → 가리키는 값 */
  private readonly found = new Map<string, unknown>();
  private readonly weights = new Map<unknown, number>();
  private steps = 0;
  private text = 0;
  private items = 0;

  constructor(root: JsonObject, exact: boolean) {
    inspect(root);
    this.root = root;
    this.exact = exact;
  }

  /** 파일이 말하지 않은 칸의 값 */
  absent<T>(empty: T): T | undefined {
    return this.exact ? empty : undefined;
  }

  note(kind: OpenApiNoteKind, place: string): void {
    const places = this.noted.get(kind) ?? new Set();
    places.add(place);
    this.noted.set(kind, places);
  }

  /** 읽는 칸(known) 말고 다른 칸이 있으면 이름을 적어 둔다. 모르는 칸도 조용히 빠지지 않게 한다 */
  unread(value: unknown, known: ReadonlySet<string>, place: string): void {
    for (const key of isObject(value) ? Object.keys(value) : []) {
      if (!known.has(key)) {
        this.skip(key, place);
      }
    }
  }

  skip(key: string, place: string): void {
    const places = this.skipped.get(key) ?? new Set();
    places.add(place);
    this.skipped.set(key, places);
  }

  notes(): OpenApiNote[] {
    for (const [key, places] of this.skipped) {
      const [first = ''] = places;
      const more = places.size > 1 ? ` 등 ${places.size}곳` : '';
      const place = `${brief(key)} (${brief(first)}${more})`;
      this.note(OpenApiNoteKind.Unread, place);
    }
    return [...this.noted].map(([kind, places]) => ({
      kind,
      count: places.size,
      places: [...places].slice(0, NOTE_PLACES).map(brief),
    }));
  }

  /** 재귀로 도는 읽기마다 한 번 */
  step(weight = 1): void {
    this.steps += weight;
    if (this.steps > MAX_STEPS) {
      throw new OpenApiRejected(OpenApiProblem.TooLarge);
    }
  }

  /** 되풀이해 읽을 수 있는 값(`$ref`가 가리키는 것 등)을 읽기 전에 그 안 전체의 무게를 센다 */
  charge(value: unknown): void {
    const known = this.weights.get(value);
    if (known !== undefined) {
      this.step(known);
      return;
    }
    const before = this.steps;
    const stack: Visit[] = [{ key: '', value, depth: 0, data: false }];
    for (let visit = stack.pop(); visit !== undefined; visit = stack.pop()) {
      this.step(weightOf(visit));
      for (const child of childVisits(visit)) {
        stack.push(child);
      }
    }
    this.weights.set(value, this.steps - before);
  }

  /** 문서에 쓸 항목 하나, 또는 고르기 칸에 고른 값 하나 */
  countItem(...texts: readonly (string | undefined)[]): void {
    this.items += 1;
    for (const text of texts) {
      this.text += text?.length ?? 0;
    }
    if (this.items > MAX_ITEMS || this.text > MAX_TEXT) {
      throw new OpenApiRejected(OpenApiProblem.TooLarge);
    }
  }

  /** 파일 안 자리 `#/…`의 값. 그 안을 읽으려면 charge로 센다 */
  lookup(ref: string): unknown {
    const value = this.found.get(ref) ?? this.find(ref);
    this.found.set(ref, value);
    return value;
  }

  /** 밖을 가리키거나 없으면 거부한다. 어디에도 요청을 보내지 않는다 */
  private find(ref: string): unknown {
    if (!ref.startsWith('#')) {
      throw new OpenApiRejected(OpenApiProblem.ExternalRef, ref);
    }
    let value: unknown = this.root;
    for (const token of ref.startsWith(LOCAL_REF) ? pointerTokens(ref) : ['']) {
      const index = listOf(value)[Number(token)];
      value = own(value, token) ?? index;
      if (value === undefined) {
        throw new OpenApiRejected(OpenApiProblem.MissingRef, ref);
      }
    }
    return value;
  }

  /** `$ref`면 끝까지 따라간 값(매개변수 · 응답 · 요청 본문 · 예시) */
  resolve(value: unknown): unknown {
    let current = value;
    for (let hop = 0; hop <= MAX_REF_HOPS; hop += 1) {
      const ref = refOf(current);
      if (ref === undefined) {
        return current;
      }
      current = this.lookup(ref);
      this.charge(current);
    }
    throw new OpenApiRejected(OpenApiProblem.RefLoop, refOf(value));
  }
}
