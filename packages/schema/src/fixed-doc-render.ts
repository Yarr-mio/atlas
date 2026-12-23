import { z } from 'zod';

/** AI용 Markdown을 일부만 읽는 조건(공통 개발 문서 설계 6절). 여러 조건은 모두 맞아야 하고, 한 조건의 값은 하나만 맞으면 된다 */
export const FixedDocFilter = z.object({
  /** 엔드포인트 태그 */
  tags: z.array(z.string().min(1)).min(1).optional(),
  /** 레포 별칭 */
  repos: z.array(z.string().min(1)).min(1).optional(),
  /** ERD 테이블 이름 */
  tables: z.array(z.string().min(1)).min(1).optional(),
});
export type FixedDocFilter = z.infer<typeof FixedDocFilter>;

/** 저장된 AI용 Markdown의 절 하나: 고르는 데 쓰는 값과 글 안 위치 [from, to) */
export const FixedDocOutlineEntry = z.object({
  /** anchor 항목 ID. 설명 글이면 null */
  itemKey: z.uuid().nullable(),
  name: z.string(),
  tags: z.array(z.string()),
  repoAlias: z.string().nullable(),
  table: z.string().nullable(),
  from: z.int(),
  to: z.int(),
});
export type FixedDocOutlineEntry = z.infer<typeof FixedDocOutlineEntry>;
