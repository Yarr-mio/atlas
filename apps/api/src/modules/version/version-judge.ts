import { PlanningKind } from '@polaris/schema';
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
