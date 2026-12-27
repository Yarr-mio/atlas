import { z } from 'zod';
import { QaCasePerson, QaCaseStatus } from './qa.ts';
import { QaBugKind, QaBugStatus } from './qa-bug.ts';
import { QaTcResult } from './qa-tc.ts';

/** 내 할 일 종류, 화면 문구 담당, 테스트, 재검증, 수정, 할당 필요 */
export const QaTaskKind = z.enum(['case', 'test', 'reverify', 'fix', 'assign']);
export type QaTaskKind = z.infer<typeof QaTaskKind>;

const TaskBase = {
  /** QA 건, TC 행, 리포트의 id */
  id: z.uuid(),
  key: z.string(),
  title: z.string(),
  /** QA 건 없이 올린 리포트는 null */
  qaCaseKey: z.string().nullable(),
  requestedBy: QaCasePerson,
  updatedAt: z.iso.datetime(),
};

export const QaCaseTask = z.object({
  ...TaskBase,
  kind: z.literal(QaTaskKind.enum.case),
  status: QaCaseStatus,
  dueOn: z.iso.date().nullable(),
  tcDone: z.int().nonnegative(),
  tcTotal: z.int().nonnegative(),
});
export type QaCaseTask = z.infer<typeof QaCaseTask>;

export const QaTestTask = z.object({
  ...TaskBase,
  kind: z.literal(QaTaskKind.enum.test),
  qaCaseKey: z.string(),
  sheetId: z.uuid(),
  /** 진행 중이 아니면 미실행인 null */
  result: QaTcResult.extract(['in_progress']).nullable(),
});
export type QaTestTask = z.infer<typeof QaTestTask>;

export const QaBugTask = z.object({
  ...TaskBase,
  kind: QaTaskKind.extract(['reverify', 'fix', 'assign']),
  bugKind: QaBugKind,
  status: QaBugStatus,
  reopened: z.boolean(),
  urgent: z.boolean(),
  /** 남긴 해결 기록 수, 없으면 0 */
  fixRound: z.int().nonnegative(),
  deploy: z.string().nullable(),
});
export type QaBugTask = z.infer<typeof QaBugTask>;

export const QaTask = z.discriminatedUnion('kind', [
  QaCaseTask,
  QaTestTask,
  QaBugTask,
]);
export type QaTask = z.infer<typeof QaTask>;

export const QaTaskList = z.object({ items: z.array(QaTask) });
export type QaTaskList = z.infer<typeof QaTaskList>;
