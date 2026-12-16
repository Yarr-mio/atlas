import { Prisma } from '@/infra/prisma/generated/client.ts';

const UNIQUE_VIOLATION = 'P2002';

/** 유일 제약 위반(동시 요청이 같은 값을 먼저 넣은 경우 포함) */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === UNIQUE_VIOLATION
  );
}

/** 검사 뒤 쓰기가 경합해 유일 제약을 어기면 먼저 검사할 때와 같은 오류로 바꾼다 */
export async function onUniqueViolation<T>(
  write: () => Promise<T>,
  conflict: () => Error,
): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw conflict();
    }
    throw error;
  }
}
