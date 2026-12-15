import { vi } from 'vitest';
import { API_BASE, HttpStatus } from '@/shared/api-client';

export const HttpMethod = {
  Get: 'GET',
  Post: 'POST',
  Put: 'PUT',
  Patch: 'PATCH',
  Delete: 'DELETE',
} as const;

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
}

export interface ApiReply {
  status?: number;
  body?: unknown;
}

const OK = 200;
// 리뷰(2026-12-17): 따로 두던 204 상수를 shared/api-client의 HttpStatus로 바꿨다

function toResponse({ status = OK, body }: ApiReply): Response {
  if (status === HttpStatus.NoContent) {
    return new Response(null, { status });
  }
  return new Response(JSON.stringify(body ?? {}), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

/** 브라우저 테스트에서 /api 호출을 handler로 대신 답한다. 부른 순서대로 calls에 남는다(path는 쿼리 포함). 답을 미루려면 Promise를 돌려준다 */
export function stubApi(
  handler: (call: ApiCall) => ApiReply | Promise<ApiReply>,
) {
  const calls: ApiCall[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const raw = input instanceof Request ? input.url : input;
    const url = new URL(raw, window.location.origin);
    const call: ApiCall = {
      method: init?.method ?? HttpMethod.Get,
      path: decodeURIComponent(
        url.pathname.slice(API_BASE.length) + url.search,
      ),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(call);
    return Promise.resolve(handler(call)).then(toResponse);
  });
  return calls;
}
