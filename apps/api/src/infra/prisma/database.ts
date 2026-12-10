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
}
