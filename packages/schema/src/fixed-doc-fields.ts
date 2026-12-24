import { z } from 'zod';
import { DocItem } from './document.ts';
import { REPOSITORY_ALIAS_MAX } from './repository.ts';

/** 공통 고정 문서(CM-2) 네 종류가 함께 쓰는 칸 모양 */
export const FIXED_DOC_NAME_MAX = 120;
export const FIXED_DOC_TEXT_MAX = 4000;
export const FIXED_DOC_EXAMPLE_MAX = 20_000;

/** 위키링크 `[[문서#이름]]`의 이름으로 쓸 수 없는 글자(`#` `|` `[` `]` 줄바꿈)를 뺀 이름 */
const LINKABLE_NAME = /^[^#|[\]\r\n]+$/;
/** 식별자: 스키마 필드 · 매개변수 · 컬럼 이름 */
const IDENTIFIER = /^[^\s#|[\]]+$/;

export const LinkableName = z
  .string()
  .trim()
  .min(1)
  .max(FIXED_DOC_NAME_MAX)
  .regex(LINKABLE_NAME);

export const IdentifierName = z
  .string()
  .trim()
  .min(1)
  .max(FIXED_DOC_NAME_MAX)
  .regex(IDENTIFIER);

export const LongText = z.string().max(FIXED_DOC_TEXT_MAX);
export const ShortText = z.string().trim().max(FIXED_DOC_NAME_MAX);
/** 레포 별칭(D-13). 프로젝트에 없는 별칭도 남는다(레포를 지워도 문서는 그대로) */
export const RepoAliasCell = z.string().trim().max(REPOSITORY_ALIAS_MAX);
/** 같은 문서 안 다른 항목 ID */
export const ItemRef = z.uuid();

/**
 * 여러 개를 고르는 칸(태그 · 에러 코드 · 담당)은 값마다 `<머리말><값>: true` 칸 하나다.
 * 두 사람이 동시에 다른 값을 더해도 둘 다 남는다. 빼면 false
 */
export const SetCellPrefix = {
  Tag: 'tag:',
  Error: 'error:',
  Owner: 'owner:',
} as const;
export type SetCellPrefix = (typeof SetCellPrefix)[keyof typeof SetCellPrefix];

/** 저장된 항목 = 공통 속성 + 종류 + 칸. 모르는 칸은 거부한다(환경 변수 값이 몰래 저장되지 않게) */
export function fixedDocItem<T extends string, S extends z.ZodRawShape>(
  type: T,
  cells: z.ZodObject<S>,
) {
  return DocItem.extend({ type: z.literal(type), ...cells.shape }).catchall(
    z.never(),
  );
}

/** 고르기 칸까지 있는 항목. 모르는 칸은 참 · 거짓만 받는다 */
export function fixedDocItemWithSets<T extends string, S extends z.ZodRawShape>(
  type: T,
  cells: z.ZodObject<S>,
) {
  return DocItem.extend({ type: z.literal(type), ...cells.shape }).catchall(
    z.boolean(),
  );
}
