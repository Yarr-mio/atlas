import { Prisma } from '@/infra/prisma/generated/client.ts';

const UNIQUE_VIOLATION = 'P2002';

/** 유일 제약 위반(동시 요청이 같은 값을 먼저 넣은 경우 포함) */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === UNIQUE_VIOLATION
  );
}
