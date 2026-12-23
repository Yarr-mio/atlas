/** 웹 주소 아래 API 경로 (개발 서버 프록시 · 운영 리버스 프록시) */
export const API_BASE = '/api';

/** 화면이 따로 다루는 HTTP 상태 */
export const HttpStatus = {
  NoContent: 204,
  Unauthorized: 401,
  NotFound: 404,
  Conflict: 409,
} as const;
const JSON_TYPE = 'application/json';

/** problem 응답(RFC 9457)을 담은 에러 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  /** 충돌(409) problem의 지금 값(있을 때만). 받는 쪽이 스키마로 읽는다 */
  readonly current: unknown;

  constructor(
    status: number,
    code: string | null,
    detail: string,
    current?: unknown,
  ) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.current = current;
  }
}

interface ProblemBody {
  code?: unknown;
  detail?: unknown;
  current?: unknown;
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as ProblemBody;
  return new ApiError(
    response.status,
    typeof body.code === 'string' ? body.code : null,
    typeof body.detail === 'string' ? body.detail : response.statusText,
    body.current,
  );
}

interface Parser<T> {
  parse(value: unknown): T;
}

/** 세션 쿠키를 싣고 API를 부른다. 응답은 @polaris/schema 스키마로 검증한다 */
export async function apiRequest<T>(
  path: string,
  schema: Parser<T>,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: { 'content-type': JSON_TYPE, ...init.headers },
  });
  if (!response.ok) {
    throw await toApiError(response);
  }
  return schema.parse(
    response.status === HttpStatus.NoContent
      ? undefined
      : await response.json(),
  );
}

/** 서버가 404로 답했다(없음 · 지움 · 다른 팀 · 휴지통) */
export function isNotFound(cause: unknown): boolean {
  return cause instanceof ApiError && cause.status === HttpStatus.NotFound;
}

/** 보여 줄 실패 문구: 서버가 준 문구, 아니면 fallback */
export const errorMessage = (cause: unknown, fallback: string): string =>
  cause instanceof ApiError ? cause.message : fallback;

/** 로그인 안 했으면(401) null. 다른 실패는 그대로 던진다 */
export async function nullIfUnauthorized<T>(
  request: Promise<T>,
): Promise<T | null> {
  try {
    return await request;
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === HttpStatus.Unauthorized) {
      return null;
    }
    throw cause;
  }
}

/** 본문 없는 응답(204)용 */
export const NoContent: Parser<void> = { parse: () => undefined };
