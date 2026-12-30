import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type QaTcHistoryPage,
  type QaTcHistoryQuery,
  type QaTcWorkbookParam,
} from '@polaris/schema';
import { z } from 'zod';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  QaTcAccess,
  WORKBOOK_NOT_FOUND,
} from '@/modules/qa-case/qa-tc-access.ts';

const Cursor = z.object({ changedAt: z.iso.datetime(), id: z.uuid() });

/** 이 변경 다음부터 이어 읽는 커서 */
export function qaTcHistoryCursor(change: {
  id: string;
  changedAt: string;
}): string {
  const { changedAt, id } = change;
  return Buffer.from(JSON.stringify({ changedAt, id })).toString('base64url');
}

function decodeCursor(cursor: string | undefined) {
  if (!cursor) {
    return null;
  }
  try {
    return Cursor.parse(
      JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')),
    );
  } catch {
    throw new AppError(
      ErrorCode.RequestInvalid,
      HttpStatus.BAD_REQUEST,
      '커서가 올바르지 않습니다.',
    );
  }
}

function scalar(value: unknown): string | number | boolean | null {
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  return null;
}

type ChangeRow = {
  id: string;
  actor: { id: string; name: string } | null;
  actorKind: 'user' | 'agent';
  viaGrantId: string | null;
  requestId: string | null;
  changedAt: Date;
  items: {
    sheetId: string | null;
    rowId: string | null;
    columnId: string | null;
    target: string;
    field: string | null;
    changeType: string;
    beforeValue: unknown;
    afterValue: unknown;
  }[];
};

function groupOf(row: ChangeRow): QaTcHistoryPage['items'][number] {
  return {
    id: row.id,
    actor: row.actor ? { userId: row.actor.id, name: row.actor.name } : null,
    actorKind: row.actorKind,
    viaGrantId: row.viaGrantId,
    requestId: row.requestId,
    changedAt: row.changedAt.toISOString(),
    items: row.items.map((item) => ({
      sheetId: item.sheetId,
      rowId: item.rowId,
      columnId: item.columnId,
      target: item.target as 'sheet' | 'column' | 'row' | 'cell',
      field: item.field,
      changeType: item.changeType as 'add' | 'edit' | 'delete' | 'restore',
      beforeValue: scalar(item.beforeValue),
      afterValue: scalar(item.afterValue),
    })),
  };
}

/** TC 수정 이력 조회 */
@Injectable()
export class QaTcHistoryService {
  private readonly access: QaTcAccess;

  constructor(@Inject(QaTcAccess) access: QaTcAccess) {
    this.access = access;
  }

  async list(
    userId: string,
    params: QaTcWorkbookParam,
    query: QaTcHistoryQuery,
  ): Promise<QaTcHistoryPage> {
    const { actor } = await this.access.scope(userId, params, false);
    const tenant = this.access.tenant(actor);
    const workbook = await tenant.qaTcWorkbook.findFirst({
      where: { qaCaseId: params.qaCaseId },
      select: { id: true },
    });
    if (!workbook) {
      throw notFoundError(WORKBOOK_NOT_FOUND);
    }
    const cursor = decodeCursor(query.cursor);
    const rows = await tenant.qaTcChange.findMany({
      where: {
        qaCaseId: params.qaCaseId,
        ...(query.actorKind ? { actorKind: query.actorKind } : {}),
        ...(query.userId ? { userId: query.userId } : {}),
        ...(query.sheetId
          ? { items: { some: { sheetId: query.sheetId } } }
          : {}),
        ...(cursor
          ? {
              OR: [
                { changedAt: { lt: new Date(cursor.changedAt) } },
                {
                  changedAt: new Date(cursor.changedAt),
                  id: { lt: cursor.id },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      include: {
        actor: { select: { id: true, name: true } },
        items: { orderBy: { position: 'asc' } },
      },
    });
    const page = rows.slice(0, query.limit);
    const items = page.map(groupOf);
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        rows.length > query.limit && last ? qaTcHistoryCursor(last) : null,
    };
  }
}
