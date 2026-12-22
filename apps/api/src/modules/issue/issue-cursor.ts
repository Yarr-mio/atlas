import { IssuePriority, IssueSort } from '@polaris/schema';
import { z } from 'zod';
import { invalidCursor } from '@/common/http/page-cursor.ts';
import type { Prisma } from '@/infra/prisma/index.ts';

const CURSOR_ENCODING = 'base64url';
const At = z.iso.datetime();
const IssueNo = z.number().int().positive();

/** 앞 쪽 마지막 이슈의 정렬 값과 번호(프로젝트 안에서 하나뿐이라 같은 정렬 값의 순서를 가른다) */
const IssueCursor = z.discriminatedUnion('sort', [
  z.object({
    sort: z.literal(IssueSort.enum.updated),
    at: At,
    number: IssueNo,
  }),
  z.object({
    sort: z.literal(IssueSort.enum.created),
    at: At,
    number: IssueNo,
  }),
  z.object({
    sort: z.literal(IssueSort.enum.priority),
    priority: IssuePriority,
    number: IssueNo,
  }),
  z.object({ sort: z.literal(IssueSort.enum.number), number: IssueNo }),
]);
type IssueCursor = z.infer<typeof IssueCursor>;

/** 커서에 담는 칸 */
export interface CursorRow {
  number: number;
  priority: IssuePriority;
  createdAt: Date;
  updatedAt: Date;
}

export const ISSUE_ORDER: Readonly<
  Record<IssueSort, Prisma.IssueOrderByWithRelationInput[]>
> = {
  updated: [{ updatedAt: 'desc' }, { number: 'desc' }],
  created: [{ createdAt: 'desc' }, { number: 'desc' }],
  priority: [{ priority: 'asc' }, { number: 'desc' }],
  number: [{ number: 'desc' }],
};

function cursorOf(sort: IssueSort, row: CursorRow): IssueCursor {
  const { number, priority } = row;
  switch (sort) {
    case IssueSort.enum.updated:
      return { sort, at: row.updatedAt.toISOString(), number };
    case IssueSort.enum.created:
      return { sort, at: row.createdAt.toISOString(), number };
    case IssueSort.enum.priority:
      return { sort, priority, number };
    case IssueSort.enum.number:
      return { sort, number };
  }
}

export function encodeIssueCursor(sort: IssueSort, row: CursorRow): string {
  return Buffer.from(JSON.stringify(cursorOf(sort, row))).toString(
    CURSOR_ENCODING,
  );
}

function decodeIssueCursor(sort: IssueSort, raw: string): IssueCursor {
  try {
    const cursor = IssueCursor.parse(
      JSON.parse(Buffer.from(raw, CURSOR_ENCODING).toString('utf8')),
    );
    if (cursor.sort === sort) {
      return cursor;
    }
  } catch {
    throw invalidCursor();
  }
  throw invalidCursor();
}

/** ISSUE_ORDER에서 커서 이슈보다 뒤에 오는 이슈. 우선순위는 enum이라 크기 비교 대신 더 낮은 값들을 늘어놓는다 */
export function afterIssueCursor(
  sort: IssueSort,
  raw: string,
): Prisma.IssueWhereInput {
  const cursor = decodeIssueCursor(sort, raw);
  const below = { number: { lt: cursor.number } };
  switch (cursor.sort) {
    case IssueSort.enum.updated: {
      const at = new Date(cursor.at);
      return { OR: [{ updatedAt: { lt: at } }, { updatedAt: at, ...below }] };
    }
    case IssueSort.enum.created: {
      const at = new Date(cursor.at);
      return { OR: [{ createdAt: { lt: at } }, { createdAt: at, ...below }] };
    }
    case IssueSort.enum.priority: {
      const { priority } = cursor;
      const order = IssuePriority.options;
      const lower = order.slice(order.indexOf(priority) + 1);
      return { OR: [{ priority: { in: lower } }, { priority, ...below }] };
    }
    case IssueSort.enum.number:
      return below;
  }
}
