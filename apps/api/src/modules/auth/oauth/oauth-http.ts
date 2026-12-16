import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { z } from 'zod';
import { AppError } from '@/common/errors/app-error.ts';

/** 제공자가 응답하지 않을 때 기다리는 시간. 넘기면 502 */
const PROVIDER_TIMEOUT_MS = 10_000;

const PROVIDER_FAILED_DETAIL =
  '로그인 제공자와 통신하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';

function providerFailed(): AppError {
  return new AppError(
    ErrorCode.AuthProviderFailed,
    HttpStatus.BAD_GATEWAY,
    PROVIDER_FAILED_DETAIL,
  );
}

/** 제공자 API를 부르고 응답을 스키마로 검증한다. 실패 · 시간 초과는 502 auth.provider_failed */
export async function fetchProvider<T extends z.ZodType>(
  url: string,
  init: RequestInit,
  schema: T,
): Promise<z.infer<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch {
    throw providerFailed();
  }
  if (!response.ok) {
    throw providerFailed();
  }
  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) {
    throw providerFailed();
  }
  return parsed.data;
}

/** 인가 코드 → 접근 토큰 응답 */
export const AccessTokenResponse = z.object({ access_token: z.string() });

export function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, accept: 'application/json' };
}
