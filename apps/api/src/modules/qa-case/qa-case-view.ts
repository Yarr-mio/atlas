import {
  type QaCase,
  qaCaseKey,
  type QaCaseScale,
  type QaCaseStatus,
} from '@polaris/schema';
import {
  type TargetRow,
  toTargets,
} from '@/modules/link-target/link-target.service.ts';

const ISO_DATE_LENGTH = 10;

const TARGET_SELECT = {
  documentId: true,
  itemKey: true,
  kind: true,
  label: true,
  code: true,
  deleted: true,
  document: { select: { type: true } },
} as const;

/** QA 건 조회에 담당, 만든 사람, 테스트 대상을 붙임 */
export const CASE_INCLUDE = {
  creator: { select: { id: true, name: true } },
  assignees: {
    include: {
      member: { include: { user: { select: { id: true, name: true } } } },
    },
    orderBy: { userId: 'asc' as const },
  },
  targets: {
    include: { anchor: { select: TARGET_SELECT } },
    orderBy: { pos: 'asc' as const },
  },
};

export interface QaCaseRow {
  id: string;
  seq: number;
  name: string;
  scale: QaCaseScale;
  status: QaCaseStatus;
  dueOn: Date | null;
  build: string | null;
  refs: string[];
  createdAt: Date;
  updatedAt: Date;
  creator: { id: string; name: string };
  assignees: { member: { user: { id: string; name: string } } }[];
  targets: { anchor: TargetRow }[];
}

export function dateOnly(value: Date): string {
  return value.toISOString().slice(0, ISO_DATE_LENGTH);
}

/** DB 행을 QA 건 응답으로 바꿈 */
export function toQaCase(row: QaCaseRow): QaCase {
  return {
    id: row.id,
    seq: row.seq,
    key: qaCaseKey(row.seq),
    name: row.name,
    scale: row.scale,
    status: row.status,
    dueOn: row.dueOn === null ? null : dateOnly(row.dueOn),
    build: row.build,
    refs: row.refs,
    targets: toTargets(row.targets.map(({ anchor }) => anchor)),
    assignees: row.assignees.map((assignee) => ({
      userId: assignee.member.user.id,
      name: assignee.member.user.name,
    })),
    createdBy: { userId: row.creator.id, name: row.creator.name },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** 마감 날짜 문자열을 Date로 바꿈 */
export function parseDueOn(
  value: string | null | undefined,
): Date | null | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null) {
    return null;
  }
  return new Date(`${value}T00:00:00.000Z`);
}
