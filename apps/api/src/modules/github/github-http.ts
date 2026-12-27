import type { z } from 'zod';
import { SECOND_MS } from '@/common/time/durations.ts';

const TIMEOUT_SECONDS = 5;
const API_VERSION = '2026-03-10';
const USER_AGENT = 'atlas-github-app';

/** GitHub와 통신하지 못했거나 뜻밖의 응답. 응답 본문은 담지 않는다(비공개 내용이 로그로 새지 않게) */
export class GitHubRequestError extends Error {
  /** 응답이 왔으면 그 상태 코드 */
  readonly status: number | null;

  constructor(status: number | null) {
    super(`GitHub 요청 실패(${status ?? '응답 없음'})`);
    this.name = 'GitHubRequestError';
    this.status = status;
  }
}

export const GitHubHeaders = {
  bearer: (token: string) => ({ authorization: `Bearer ${token}` }),
  basic: (user: string, password: string) => ({
    authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
  }),
} as const;

export interface GitHubRequest {
  method?: 'GET' | 'POST' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
}

/** GitHub를 부른다. 2xx가 아니면 GitHubRequestError */
export async function requestGitHub(
  url: string,
  { method = 'GET', headers = {}, body }: GitHubRequest = {},
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': USER_AGENT,
        'x-github-api-version': API_VERSION,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_SECONDS * SECOND_MS),
    });
  } catch {
    throw new GitHubRequestError(null);
  }
  if (!response.ok) {
    throw new GitHubRequestError(response.status);
  }
  return response;
}

/** 응답 본문을 스키마로 확인해 돌려준다. 모양이 다르면 GitHubRequestError */
export async function fetchGitHub<T extends z.ZodType>(
  url: string,
  schema: T,
  request?: GitHubRequest,
): Promise<z.infer<T>> {
  const response = await requestGitHub(url, request);
  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) {
    throw new GitHubRequestError(response.status);
  }
  return parsed.data;
}
