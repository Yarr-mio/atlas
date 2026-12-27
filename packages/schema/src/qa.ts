import { z } from 'zod';
import { LinkTarget, LinkTargetRef } from './link-target.ts';
import { ProjectParam } from './project.ts';

export const QA_CASE_NAME_MAX = 120;
export const QA_CASE_BUILD_MAX = 80;
export const QA_CASE_REF_MAX = 80;
export const QA_CASE_REFS_MAX = 20;
export const QA_CASE_TARGETS_MAX = 20;
export const QA_CASE_ASSIGNEES_MAX = 50;
/** PostgreSQL INTEGER 상한이며 이보다 큰 번호는 400으로 거절함 */
export const QA_CASE_SEQ_MAX = 2_147_483_647;

/** 화면 문구 전체/가벼운 건이며 가벼운 건의 동작 차이는 후속 */
export const QaCaseScale = z.enum(['full', 'light']);
export type QaCaseScale = z.infer<typeof QaCaseScale>;

/** 화면 문구 준비/진행 중/1차 테스트/2차 테스트/확인 대기/완료 */
export const QaCaseStatus = z.enum([
  'preparing',
  'in_progress',
  'first_test',
  'second_test',
  'awaiting_confirmation',
  'done',
]);
export type QaCaseStatus = z.infer<typeof QaCaseStatus>;

export const QaCaseName = z.string().trim().min(1).max(QA_CASE_NAME_MAX);
export const QaCaseBuild = z.string().trim().min(1).max(QA_CASE_BUILD_MAX);
export const QaCaseRef = z.string().trim().min(1).max(QA_CASE_REF_MAX);

const AssigneeIds = z
  .array(z.uuid())
  .min(1)
  .max(QA_CASE_ASSIGNEES_MAX)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: '담당자가 중복되었습니다.',
  });

const Refs = z.array(QaCaseRef).max(QA_CASE_REFS_MAX);

const Targets = z
  .array(LinkTargetRef)
  .max(QA_CASE_TARGETS_MAX)
  .refine(
    (items) =>
      new Set(items.map((item) => `${item.documentId}:${item.itemKey}`))
        .size === items.length,
    { message: '테스트 대상이 중복되었습니다.' },
  );

export const QaCaseParam = ProjectParam.extend({
  qaCaseId: z.uuid(),
});
export type QaCaseParam = z.infer<typeof QaCaseParam>;

/** 경로의 seq이며 문자열로 와도 1 이상 상한 이하 정수만 받음 */
export const QaCaseSeq = z.coerce.number().int().min(1).max(QA_CASE_SEQ_MAX);
export type QaCaseSeq = z.infer<typeof QaCaseSeq>;

export const QaCaseSeqParam = ProjectParam.extend({
  seq: QaCaseSeq,
});
export type QaCaseSeqParam = z.infer<typeof QaCaseSeqParam>;

export const QaCaseListQuery = z.object({
  status: QaCaseStatus.optional(),
  assigneeId: z.uuid().optional(),
});
export type QaCaseListQuery = z.infer<typeof QaCaseListQuery>;

/** 생성 시 상태/번호/만든 사람은 서버가 정함 */
export const CreateQaCaseInput = z.object({
  name: QaCaseName,
  assigneeIds: AssigneeIds,
  scale: QaCaseScale.optional(),
  dueOn: z.iso.date().nullable().optional(),
  build: QaCaseBuild.nullable().optional(),
  refs: Refs.optional(),
  targets: Targets.optional(),
});
export type CreateQaCaseInput = z.infer<typeof CreateQaCaseInput>;

export const UpdateQaCaseInput = z
  .object({
    name: QaCaseName.optional(),
    assigneeIds: AssigneeIds.optional(),
    scale: QaCaseScale.optional(),
    status: QaCaseStatus.optional(),
    dueOn: z.iso.date().nullable().optional(),
    build: QaCaseBuild.nullable().optional(),
    refs: Refs.optional(),
    targets: Targets.optional(),
  })
  .refine(
    (v) =>
      v.name !== undefined ||
      v.assigneeIds !== undefined ||
      v.scale !== undefined ||
      v.status !== undefined ||
      v.dueOn !== undefined ||
      v.build !== undefined ||
      v.refs !== undefined ||
      v.targets !== undefined,
    { message: '바꿀 값이 하나는 있어야 한다' },
  );
export type UpdateQaCaseInput = z.infer<typeof UpdateQaCaseInput>;

export const QaCasePerson = z.object({
  userId: z.uuid(),
  name: z.string(),
});
export type QaCasePerson = z.infer<typeof QaCasePerson>;

export const QaCase = z.object({
  id: z.uuid(),
  seq: z.int().positive(),
  key: z.string(),
  name: z.string(),
  scale: QaCaseScale,
  status: QaCaseStatus,
  dueOn: z.iso.date().nullable(),
  build: z.string().nullable(),
  refs: z.array(z.string()),
  targets: z.array(LinkTarget),
  assignees: z.array(QaCasePerson),
  createdBy: QaCasePerson,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type QaCase = z.infer<typeof QaCase>;

/** 목록의 QA 건, 버그 리포트 목록의 열림과 같은 기준으로 센 열린 버그 수 */
export const QaCaseListItem = QaCase.extend({
  openBugCount: z.int().nonnegative(),
});
export type QaCaseListItem = z.infer<typeof QaCaseListItem>;

export const QaCaseList = z.object({ items: z.array(QaCaseListItem) });
export type QaCaseList = z.infer<typeof QaCaseList>;

/** 화면 표기용 QA 번호 */
export function qaCaseKey(seq: number): string {
  return `QA-${seq}`;
}
