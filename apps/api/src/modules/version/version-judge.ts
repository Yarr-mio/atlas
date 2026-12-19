import { HttpStatus } from '@nestjs/common';
import { ErrorCode, PlanningKind } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { DocumentType } from '@/infra/prisma/index.ts';

/** 버전을 달 수 있는 문서인지(저장 L3: 기획 문서만) */
export type VersionJudge = (document: {
  id: string;
  type: DocumentType;
}) => boolean;

/** 지금 문서 종류는 모두 기획 문서다. 개발 문서 종류가 생기면(W11) 여기서 거른다 */
export const tagsVersions: VersionJudge = ({ type }) =>
  PlanningKind.safeParse(type).success;

export const VERSION_JUDGE = Symbol('VERSION_JUDGE');

const DOCUMENT_UNSUPPORTED = '버전은 기획 문서에만 달 수 있습니다.';

/** 버전을 다룰 수 없는 문서(개발 문서)면 400 */
export function assertVersioned(
  judge: VersionJudge,
  document: Parameters<VersionJudge>[0],
): void {
  if (!judge(document)) {
    throw new AppError(
      ErrorCode.VersionDocumentUnsupported,
      HttpStatus.BAD_REQUEST,
      DOCUMENT_UNSUPPORTED,
    );
  }
}
