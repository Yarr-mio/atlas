import { Inject, Injectable } from '@nestjs/common';
import type { AuditAction, AuditEntry } from '@polaris/schema';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';

const AUDIT_PAGE = 100;

export interface AuditRecord {
  workspaceId: string;
  actorUserId: string | null;
  action: AuditAction;
  targetType: string;
  targetId: string | null;
  targetLabel: string;
  metadata?: Record<string, string | number | null>;
}

/** 감사 로그 기록 · 조회 (B-7) */
@Injectable()
export class AuditService {
  private readonly db: Database;

  constructor(@Inject(Database) db: Database) {
    this.db = db;
  }

  /** 바꾸는 쓰기와 같은 트랜잭션 클라이언트로 남긴다 */
  async record(
    client: Pick<TenantClient, 'auditLog'>,
    entry: AuditRecord,
  ): Promise<void> {
    await client.auditLog.create({
      data: { ...entry, metadata: entry.metadata ?? {} },
    });
  }

  async list(workspaceId: string): Promise<AuditEntry[]> {
    const rows = await this.db.tenant(workspaceId).auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: AUDIT_PAGE,
      include: { actor: { select: { name: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      at: row.createdAt.toISOString(),
      actorName: row.actor?.name ?? null,
      action: row.action,
      targetLabel: row.targetLabel,
    }));
  }
}
