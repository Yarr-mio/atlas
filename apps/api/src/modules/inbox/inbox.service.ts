import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ErrorCode,
  INBOX_RESOLVES_ON_OPEN,
  type InboxCount,
  type InboxItemParam,
  type InboxList,
  type InboxListQuery,
  InboxTab,
  SseOp,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  decodePageCursor,
  encodePageCursor,
} from '@/common/http/page-cursor.ts';
import { Database } from '@/infra/prisma/index.ts';
import { inboxItemChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { INBOX_ITEM_SELECT } from '@/modules/inbox/inbox-item-view.ts';
import { toInboxItems } from '@/modules/inbox/read-inbox-items.ts';
import { WorkspaceAccess } from '@/modules/workspace/workspace-access.service.ts';

/** 커서 행 자신은 건너뛴다 */
const SKIP_CURSOR_ROW = 1;
const ITEM_NOT_FOUND = '요청을 찾을 수 없습니다.';
const RESOLVE_BY_RESPONSE = '이 요청은 응답해야 해결됩니다.';

/** 내 받은함(C17): 목록 · 미해결 수 · 해결. 받는 사람 본인의 행만 보인다(남의 행은 404) */
@Injectable()
export class InboxService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly bus: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(RealtimeBus) bus: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.bus = bus;
  }

  /** 최신순(R-3 커서). 미해결 탭은 resolved_at이 빈 행, 해결됨 탭은 찬 행 */
  async list(
    userId: string,
    ws: string,
    query: InboxListQuery,
  ): Promise<InboxList> {
    const { workspaceId } = await this.access.actorFor(ws, userId);
    const cursorId =
      query.cursor === undefined ? undefined : decodePageCursor(query.cursor);
    const tenant = this.db.tenant(workspaceId);
    const rows = await tenant.inboxItem.findMany({
      where: {
        recipientId: userId,
        resolvedAt: query.tab === InboxTab.enum.open ? null : { not: null },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(cursorId !== undefined && {
        cursor: { workspaceId_id: { workspaceId, id: cursorId } },
        skip: SKIP_CURSOR_ROW,
      }),
      select: INBOX_ITEM_SELECT,
    });
    const page = rows.slice(0, query.limit);
    const last = page.at(-1);
    return {
      items: await toInboxItems(tenant, page),
      nextCursor:
        rows.length > query.limit && last ? encodePageCursor(last.id) : null,
    };
  }

  async count(userId: string, ws: string): Promise<InboxCount> {
    const { workspaceId } = await this.access.actorFor(ws, userId);
    const open = await this.db.tenant(workspaceId).inboxItem.count({
      where: { recipientId: userId, resolvedAt: null },
    });
    return { open };
  }

  /** 눌러 대상으로 이동할 때 해결(알림 노트 2절). 이미 해결됐으면 그대로 둔다 */
  async resolve(userId: string, { ws, itemId }: InboxItemParam): Promise<void> {
    const { workspaceId } = await this.access.actorFor(ws, userId);
    const tenant = this.db.tenant(workspaceId);
    const item = await tenant.inboxItem.findFirst({
      where: { id: itemId, recipientId: userId },
      select: { kind: true },
    });
    if (!item) {
      throw notFoundError(ITEM_NOT_FOUND);
    }
    if (!INBOX_RESOLVES_ON_OPEN[item.kind]) {
      throw new AppError(
        ErrorCode.InboxResolveByResponse,
        HttpStatus.CONFLICT,
        RESOLVE_BY_RESPONSE,
      );
    }
    const { count } = await tenant.inboxItem.updateMany({
      where: { id: itemId, recipientId: userId, resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
    if (count > 0) {
      this.bus.publish(
        workspaceId,
        inboxItemChanged(userId, SseOp.enum.updated),
      );
    }
  }
}
