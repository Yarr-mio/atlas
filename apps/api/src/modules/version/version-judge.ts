import { HttpStatus } from '@nestjs/common';
import { ErrorCode, PlanningKind } from '@polaris/schema';
import { AppError } from '@/common/errors/app-error.ts';
import type { DocumentType } from '@/infra/prisma/index.ts';

/** 버전을 달 수 있는 문서인지(저장 L3: 기획 문서만) */
export type VersionJudge = (document: {
  id: string;
  type: DocumentType;
}) => boolean;

/** 기획 문서 종류만 버전을 단다(개발 문서 dev_doc은 버전 없음, D-12) */
export const tagsVersions: VersionJudge = ({ type }) =>
  PlanningKind.safeParse(type).success;

export const VERSION_JUDGE = Symbol('VERSION_JUDGE');

const DOCUMENT_UNSUPPORTED = '버전은 기획 문서에만 달 수 있습니다.';

/** 버전을 다룰 수 없는 문서(개발 문서)면 400. 통과하면 종류가 기획 문서로 좁혀진다 */
export function assertVersioned<T extends Parameters<VersionJudge>[0]>(
  judge: VersionJudge,
  document: T,
): asserts document is T & { type: PlanningKind } {
  if (!judge(document) || !PlanningKind.safeParse(document.type).success) {
    throw new AppError(
      ErrorCode.VersionDocumentUnsupported,
      HttpStatus.BAD_REQUEST,
      DOCUMENT_UNSUPPORTED,
    );
  }
}
