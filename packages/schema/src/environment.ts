import { z } from 'zod';
import { DocumentContent } from './document.ts';
import {
  FIXED_DOC_NAME_MAX,
  fixedDocItem,
  fixedDocItemWithSets,
  LinkableName,
  LongText,
  RepoAliasCell,
  ShortText,
} from './fixed-doc-fields.ts';

/** 환경 · 배포 항목 종류(공통 개발 문서 설계 4절). 둘 다 anchor. 실행 · 배포 절차는 문서의 Markdown 본문(Y.Text) */
export const EnvironmentItemType = z.enum(['environment', 'env_var']);
export type EnvironmentItemType = z.infer<typeof EnvironmentItemType>;

/** 미리 주는 환경 이름. 직접 쓴 이름도 된다 */
export const ENVIRONMENT_NAMES = ['local', 'dev', 'staging', 'prod'] as const;

const HTTP_URL = /^(https?:\/\/\S+)?$/;
const UPPER_SNAKE = /^[A-Z][A-Z0-9_]*$/;

/** 환경. 담당은 고르기 칸(SetCellPrefix.Owner) */
export const EnvironmentCells = z.object({
  name: LinkableName,
  url: ShortText.regex(HTTP_URL).default(''),
  deployMethod: LongText.default(''),
});
export type EnvironmentCells = z.infer<typeof EnvironmentCells>;

/** 환경 변수. 값 칸은 없다. 예시가 비밀처럼 보여도 받는다(넣은 사람 화면에만 경고한다, AC-CM-07) */
export const EnvVarCells = z.object({
  name: z.string().trim().max(FIXED_DOC_NAME_MAX).regex(UPPER_SNAKE),
  description: LongText.default(''),
  repoAlias: RepoAliasCell.nullable().default(null),
  required: z.boolean().default(true),
  secret: z.boolean().default(false),
  example: ShortText.default(''),
});
export type EnvVarCells = z.infer<typeof EnvVarCells>;

/**
 * 비밀 변수에는 예시를 두지 않는다. 명령만 지키고 저장 검증은 보지 않는다:
 * 정상 명령 둘이 동시에 합쳐지면 어길 수 있고, 거부하면 문서 전체가 저장되지 않는다
 */
export function hidesSecretExample({
  secret,
  example,
}: Pick<EnvVarCells, 'secret' | 'example'>): boolean {
  return !secret || example === '';
}

export const EnvironmentItem = z.discriminatedUnion('type', [
  fixedDocItemWithSets(EnvironmentItemType.enum.environment, EnvironmentCells),
  fixedDocItem(EnvironmentItemType.enum.env_var, EnvVarCells),
]);

/** 환경 · 배포 JSON. 저장 때 이것으로 검증한다(S-6) */
export const EnvironmentContent = DocumentContent.extend({
  items: z.record(z.uuid(), EnvironmentItem),
});
