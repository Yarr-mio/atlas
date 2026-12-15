import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@polaris/schema';
import { z } from 'zod';
import { AppError } from '@/common/errors/app-error.ts';

const PROVIDER_FAILED_DETAIL =
  '로그인 제공자와 통신하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';

function providerFailed(): AppError {
  return new AppError(
    ErrorCode.AuthProviderFailed,
    HttpStatus.BAD_GATEWAY,
    PROVIDER_FAILED_DETAIL,
  );
}

/** 제공자 API를 부르고 응답을 스키마로 검증한다. 실패는 502 auth.provider_failed */
export async function fetchProvider<T extends z.ZodType>(
  url: string,
  init: RequestInit,
  schema: T,
): Promise<z.infer<T>> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw providerFailed();
  }
  if (!response.ok) {
    throw providerFailed();
  }
  // 리뷰(2026-12-17): 동작 바뀜. 제공자가 JSON이 아닌 본문을 주면 response.json()이 던져 500이 됐다. 검증 실패와 같은 502로
  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) {
    throw providerFailed();
  }
  return parsed.data;
}

// 리뷰(2026-12-17): Google · GitHub 클라이언트가 각자 두던 같은 토큰 응답 스키마를 모았다
/** 인가 코드 → 접근 토큰 응답 */
export const AccessTokenResponse = z.object({ access_token: z.string() });

export function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, accept: 'application/json' };
}
