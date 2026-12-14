import { z } from 'zod';
import { ProjectParam } from './project.ts';

/** 휴지통에 들어간 뒤 저절로 영구 삭제되기까지 (저장 S-12) */
export const TRASH_RETENTION_DAYS = 30;

/** 휴지통에 넣을 수 있는 대상 종류(저장 S-12). 구현은 개발 문서 W11 · 이슈 W13이 더한다 */
export const TrashKind = z.enum(['dev_document', 'issue']);
export type TrashKind = z.infer<typeof TrashKind>;

export const TrashItem = z.object({
  id: z.uuid(),
  kind: TrashKind,
  targetId: z.uuid(),
  label: z.string(),
  /** 지운 사람이 팀을 떠났거나 시스템이면 null */
  deletedByName: z.string().nullable(),
  deletedAt: z.iso.datetime(),
  /** 30일 정리가 지우는 시각 */
  purgeAt: z.iso.datetime(),
});
export type TrashItem = z.infer<typeof TrashItem>;

/** F10 목록. canPurge는 보는 사람이 영구 삭제할 수 있는지(trash.purge) */
export const TrashList = z.object({
  items: z.array(TrashItem),
  canPurge: z.boolean(),
});
export type TrashList = z.infer<typeof TrashList>;

export const MoveToTrashInput = z.object({
  kind: TrashKind,
  targetId: z.uuid(),
});
export type MoveToTrashInput = z.infer<typeof MoveToTrashInput>;

export const TrashItemParam = ProjectParam.extend({ itemId: z.uuid() });
export type TrashItemParam = z.infer<typeof TrashItemParam>;
