import { z } from 'zod';
import { AnchorKind } from './link.ts';
import { PlanningKind } from './project.ts';
import { VersionLabel } from './version-label.ts';

/** 비교 한쪽이 태그가 아니라 지금 문서(변경 중)일 때의 값 */
export const VERSION_NOW = 'now';

/** 비교 한쪽: 같은 문서의 버전 id 또는 지금(CD-28) */
export const VersionSide = z.union([z.literal(VERSION_NOW), z.uuid()]);
export type VersionSide = z.infer<typeof VersionSide>;

/** 버전 비교 조회(C15-2): 이전(from) → 이후(to) */
export const VersionCompareQuery = z.object({
  from: VersionSide,
  to: VersionSide,
});
export type VersionCompareQuery = z.infer<typeof VersionCompareQuery>;

/** 비교에서 항목 하나의 변화. 순서만 바뀌면 moved(변경 아님), 지웠다 되살린 항목은 added */
export const VersionChangeKind = z.enum([
  'added',
  'updated',
  'moved',
  'deleted',
]);
export type VersionChangeKind = z.infer<typeof VersionChangeKind>;

/** 바뀐 칸 하나: 칸 이름과 앞뒤 평문. 없던 칸 · 없어진 칸은 null */
export const VersionFieldChange = z.object({
  key: z.string(),
  label: z.string(),
  before: z.string().nullable(),
  after: z.string().nullable(),
});
export type VersionFieldChange = z.infer<typeof VersionFieldChange>;

/** anchor 하나의 변화. 기획 변경 알림(CD-20)이 itemKey · anchorKind로 바뀐 항목을 찾는다 */
export const VersionChange = z.object({
  itemKey: z.uuid(),
  anchorKind: AnchorKind,
  kind: VersionChangeKind,
  label: z.string(),
  code: z.string().nullable(),
  fields: z.array(VersionFieldChange),
});
export type VersionChange = z.infer<typeof VersionChange>;

/** 비교 한쪽의 이름. 지금이면 versionId · label이 null */
export const VersionCompareEnd = z.object({
  versionId: z.uuid().nullable(),
  label: VersionLabel.nullable(),
});
export type VersionCompareEnd = z.infer<typeof VersionCompareEnd>;

/** 두 상태의 항목(anchor) 단위 비교 결과 */
export const VersionCompare = z.object({
  documentType: PlanningKind,
  from: VersionCompareEnd,
  to: VersionCompareEnd,
  changes: z.array(VersionChange),
});
export type VersionCompare = z.infer<typeof VersionCompare>;
