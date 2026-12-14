import { Inject, Injectable } from '@nestjs/common';
import type { PrismaClient } from '@/infra/prisma/generated/client.ts';
import { PrismaService } from '@/infra/prisma/prisma.service.ts';
import {
  scopeToWorkspace,
  type TenantClient,
} from '@/infra/prisma/tenant-client.ts';

/** 워크스페이스 밖 전역 테이블 */
export type GlobalClient = Pick<
  PrismaClient,
  | 'user'
  | 'authIdentity'
  | 'session'
  | 'emailLoginCode'
  | 'workspace'
  | '$transaction'
>;

/** 모듈 서비스가 쓰는 유일한 DB 입구 (ERD E-2, R-8) */
@Injectable()
export class Database {
  private readonly prisma: PrismaService;

  constructor(@Inject(PrismaService) prisma: PrismaService) {
    this.prisma = prisma;
  }

  get global(): GlobalClient {
    return this.prisma;
  }

  /** workspaceId는 요청 URL · 세션으로 확정한 actor의 워크스페이스만 넘긴다 */
  tenant(workspaceId: string): TenantClient {
    return scopeToWorkspace(this.prisma, workspaceId);
  }

  /** 문서 id → 워크스페이스 id. 문서 연결 인증이 actor를 정하기 전에만 쓴다(테넌트 범위 밖 조회) */
  async documentWorkspace(documentId: string): Promise<string | null> {
    const row = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: { workspaceId: true },
    });
    return row?.workspaceId ?? null;
  }

  /** before 이전에 휴지통에 들어간 항목의 팀. 30일 정리가 팀마다 테넌트 클라이언트로 지우기 전에만 쓴다(테넌트 범위 밖 조회) */
  async workspacesWithTrashBefore(before: Date): Promise<string[]> {
    const rows = await this.prisma.trashItem.findMany({
      where: { deletedAt: { lt: before } },
      distinct: ['workspaceId'],
      select: { workspaceId: true },
    });
    return rows.map((row) => row.workspaceId);
  }
}
